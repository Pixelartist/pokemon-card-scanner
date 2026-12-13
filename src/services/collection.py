"""Collection management service."""
import logging
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone
import sqlite3
import json
import unicodedata
import requests

from api.models.database import get_db_connection
from api.models.schemas import CollectionItemCreate, BinderCreate, BinderUpdate

logger = logging.getLogger(__name__)


def _fold(text):
    """Case- and umlaut-blind form of `text`, shared by search and name sorting.

    casefold() folds sharp s to "ss", and stripping the marks NFKD splits off
    puts ä/ö/ü next to a/o/u instead of after z: "Äpfel" sorts under A and
    "uber" finds "Über".
    """
    folded = unicodedata.normalize("NFKD", str(text or "").casefold())
    return "".join(ch for ch in folded if not unicodedata.combining(ch))


def _value_from_prices(prices, quantity):
    """Return (value_eur, value_usd) for `quantity` copies from a price dict.

    Handles both the TCGdex shape (flat `trend` / nested `normal.market`) and
    the pokemontcg shape (`prices.trendPrice` / `prices.normal.market`).
    Single source of truth: this used to be duplicated in `get_stats` and
    `_card_value_no_glow`.
    """
    quantity = int(quantity or 1)
    if not prices:
        return 0.0, 0.0

    value_eur = 0.0
    value_usd = 0.0
    cm = prices.get("cardmarket", {}) or {}
    tcg = prices.get("tcgplayer", {}) or {}

    if isinstance(cm, dict):
        if cm.get("trend"):
            value_eur = float(cm["trend"])
        elif cm.get("avg30"):
            value_eur = float(cm["avg30"])
        elif isinstance(cm.get("prices"), dict):
            cm_prices = cm["prices"]
            if cm_prices.get("trendPrice"):
                value_eur = float(cm_prices["trendPrice"])
            elif cm_prices.get("avg30"):
                value_eur = float(cm_prices["avg30"])

    if isinstance(tcg, dict):
        if isinstance(tcg.get("normal"), dict) and tcg["normal"].get("market"):
            value_usd = float(tcg["normal"]["market"])
        elif isinstance(tcg.get("reverse-holofoil"), dict) and tcg["reverse-holofoil"].get("market"):
            value_usd = float(tcg["reverse-holofoil"]["market"])
        elif isinstance(tcg.get("prices"), dict):
            tcg_prices = tcg["prices"]
            if isinstance(tcg_prices.get("normal"), dict) and tcg_prices["normal"].get("market"):
                value_usd = float(tcg_prices["normal"]["market"])
            elif isinstance(tcg_prices.get("reverseHolofoil"), dict) and tcg_prices["reverseHolofoil"].get("market"):
                value_usd = float(tcg_prices["reverseHolofoil"]["market"])

    value_eur *= quantity
    value_usd *= quantity
    # TCGPlayer has no price for many German/vintage cards: derive USD from EUR
    # so the two totals don't diverge by an order of magnitude.
    if value_usd == 0.0 and value_eur > 0.0:
        value_usd = round(value_eur * 1.18, 2)
    return round(value_eur, 2), round(value_usd, 2)


def _normalize_images(images, ptcg_id):
    """Prefer locally-served card images; fix extension-less TCGdex URLs.

    The TCGdex API returns image URLs WITHOUT a file extension
    (e.g. https://assets.tcgdex.net/en/swsh/swsh10/046) which serve an
    HTML error page instead of the image. Local copies live under
    data/clip_images/{id}.jpg and data/images/tcgdex/en/{id}.png and are
    served at /static/clip_images and /static/card_images/tcgdex/en.
    """
    if not images:
        return images
    from pathlib import Path
    base = Path(__file__).resolve().parent.parent.parent / "data"
    local = ""
    if ptcg_id:
        candidates = [(base / "clip_images" / f"{ptcg_id}.jpg",
                       f"/static/clip_images/{ptcg_id}.jpg")]
        if ptcg_id.startswith("de_"):
            candidates.append(
                (base / "german_cards" / "images" / f"de_{ptcg_id[3:]}.png",
                 f"/static/german_cards/images/de_{ptcg_id[3:]}.png"))
        candidates += [
            (base / "images" / "tcgdex" / "en" / f"{ptcg_id}.png",
             f"/static/card_images/tcgdex/en/{ptcg_id}.png"),
            (base / "images" / "tcgdex" / "en" / f"{ptcg_id}.jpg",
             f"/static/card_images/tcgdex/en/{ptcg_id}.jpg"),
        ]
        for full, url in candidates:
            if full.exists():
                local = url
                break

    def _static_file_exists(url):
        """Does a /static/... URL resolve to a file on disk?

        Stored paths can go stale (a .webp whose download was pruned later);
        an unknown mount is left alone rather than second-guessed.
        """
        rel = url[len("/static/"):]
        static_images = Path(__file__).resolve().parent.parent / "static" / "images"
        for prefix, directory in (
            ("clip_images/", base / "clip_images"),
            ("german_cards/images/", base / "german_cards" / "images"),
            ("card_images/", base / "images"),
            ("tcgdex/", base / "images" / "tcgdex"),
            ("pocket/", base / "images" / "pocket"),
            ("sets/", base / "images" / "sets"),
            ("boosters/", base / "images" / "boosters"),
            ("images/", static_images),
        ):
            if rel.startswith(prefix):
                return (directory / rel[len(prefix):]).is_file()
        return True

    def fix(u):
        if not isinstance(u, str) or not u:
            return u
        # A value already pointing at one of our own files is the art the row
        # stores (the German print, say); keep it over the generic copy - but
        # only while the file is still there, or a stale path would win over
        # the copy we do have.
        if u.startswith("/static/") and _static_file_exists(u):
            return u
        if local:
            return local
        # extension-less TCGdex URL -> append .png so it resolves
        if u.startswith("http") and u.rsplit(".", 1)[-1].lower() not in ("png", "jpg", "jpeg", "webp", "gif"):
            return u + ".png"
        return u

    if isinstance(images, dict):
        out = dict(images)
        for k in ("small", "large", "hd"):
            if k in out:
                out[k] = fix(out[k])
        # Catalogue rows key their art by language ("en", "de", ...) instead of
        # small/large. Without this they reached the UI with neither key and it
        # showed a placeholder.
        if not out.get("small") and not out.get("large"):
            stored = next((v for v in out.values() if isinstance(v, str) and v), "")
            art = fix(stored) if stored else local
            if art:
                out["small"] = out["large"] = art
        return out
    if isinstance(images, str):
        return fix(images)
    return images


class CollectionService:
    """Manages the user's Pokemon card collection."""

    def __init__(self):
        # Schema creation happens once at startup (api.main imports init_db).
        # Running the full DDL + index pass on every construction was overhead:
        # it fired at import and again on every /api/cards/{id}/create-or-get.
        pass

    def _get_conn(self) -> sqlite3.Connection:
        conn = get_db_connection()
        conn.row_factory = sqlite3.Row
        return conn

    def add_card(self, item: CollectionItemCreate, user_id: int = 1) -> Dict[str, Any]:
        """Add a card to the collection."""
        conn = self._get_conn()
        try:
            cursor = conn.cursor()
            cursor.execute(
                """INSERT INTO collection_items 
                   (card_id, user_id, condition, language, quantity, notes, 
                    is_reverse_holo, is_first_edition, scan_image_path, crop_image_path, date_acquired)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (item.card_id, user_id, item.condition, item.language, item.quantity,
                 item.notes, item.is_reverse_holo, item.is_first_edition,
                 item.scan_image_path, item.crop_image_path, datetime.now(timezone.utc).strftime('%Y-%m-%d'))
            )
            conn.commit()
            item_id = cursor.lastrowid
            return self.get_item(item_id, user_id)
        finally:
            conn.close()

    def add_cards_batch(self, items: List[CollectionItemCreate], user_id: int = 1) -> List[Dict[str, Any]]:
        """Add multiple cards to the collection."""
        conn = self._get_conn()
        try:
            cursor = conn.cursor()
            saved_items = []
            for item in items:
                cursor.execute(
                    """INSERT INTO collection_items 
                       (card_id, user_id, condition, language, quantity, notes,
                        is_reverse_holo, is_first_edition, scan_image_path, crop_image_path, date_acquired)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (item.card_id, user_id, item.condition, item.language, item.quantity,
                     item.notes, item.is_reverse_holo, item.is_first_edition,
                     item.scan_image_path, item.crop_image_path, datetime.now(timezone.utc).strftime('%Y-%m-%d'))
                )
                saved_items.append(self.get_item(cursor.lastrowid, user_id))
            conn.commit()
            return saved_items
        except Exception as e:
            conn.rollback()
            logger.error(f"Batch add error: {e}")
            raise
        finally:
            conn.close()

    def get_all_items(self, limit=100, offset=0, user_id=None, search=None, sort="newest"):
        """Get all collection items with card details (includes value tiers for glow effects).

        Glow tiers are computed across the FULL portfolio, not just the current page.
        """
        conn = self._get_conn()
        try:
            cursor = conn.cursor()
            if user_id:
                cursor.execute(
                    """SELECT ci.*, c.name as card_name, c.ptcg_id, c.number, c.rarity,
                               c.set_name, c.images, c.hp, c.types, s.name as set_display_name, s.ptcg_id as set_code
                        FROM collection_items ci
                        LEFT JOIN cards c ON ci.card_id = c.id
                        LEFT JOIN sets s ON c.set_id = s.id OR (c.set_id IS NULL AND c.set_name = s.ptcg_id)
                        WHERE ci.user_id = ?
                        ORDER BY ci.added_at DESC""",
                    (user_id,)
                )
            else:
                cursor.execute(
                    """SELECT ci.*, c.name as card_name, c.ptcg_id, c.number, c.rarity,
                               c.set_name, c.images, c.hp, c.types, s.name as set_display_name, s.ptcg_id as set_code
                        FROM collection_items ci
                        LEFT JOIN cards c ON ci.card_id = c.id
                        LEFT JOIN sets s ON c.set_id = s.id OR (c.set_id IS NULL AND c.set_name = s.ptcg_id)
                        ORDER BY ci.added_at DESC""")

            all_rows = cursor.fetchall()
        finally:
            conn.close()

        # Batch-fetch prices once per DISTINCT card (was once per row, so a
        # collection with 50 copies of one card made 50 cache lookups).
        from services.price_cache import get_prices_cached
        ptcg_ids = {r['ptcg_id'] for r in all_rows if r['ptcg_id']}
        price_map = {}
        for pid in ptcg_ids:
            try:
                price_map[pid] = get_prices_cached(pid)
            except Exception:
                pass

        # Compute values for all items
        all_results = []
        for row in all_rows:
            ptcg_id = row['ptcg_id'] or ''
            prices = price_map.get(ptcg_id)
            value_eur, value_usd = self._card_value_no_glow(ptcg_id, prices, row)
            all_results.append({
                'row': row,
                'value_eur': value_eur,
                'value_usd': value_usd,
                'ptcg_id': ptcg_id,
            })

        # Rank by portfolio value and assign glow tiers (top 3)
        val_items = [r for r in all_results if r['value_eur'] > 0 or r['value_usd'] > 0]
        sorted_items = sorted(val_items, key=lambda x: max(x['value_eur'], x['value_usd']), reverse=True)
        tier_map = {}
        for i, item in enumerate(sorted_items[:3]):
            row_id = item['row']['id']
            tier_map[row_id] = ['gold', 'silver', 'bronze'][i]

        # Search narrows what is shown, not how the portfolio ranks: the glow
        # tiers above stay computed over every item. Matched fields are what the
        # gallery prints for a card: its name, its set (the stored code or the
        # joined display name) and its number.
        if search:
            needle = _fold(search.strip())
            if needle:
                fields = ('card_name', 'set_name', 'set_display_name', 'number')
                all_results = [
                    r for r in all_results
                    if any(needle in _fold(r['row'][field]) for field in fields)
                ]

        # Order before the page is cut, so "By Name" pages alphabetically instead of
        # alphabetically within each page. newest (and any unrecognised value) is
        # the query's own ORDER BY, so it needs no pass. added_at is an ISO-like
        # string, so comparing it as text is chronological, and the sort is stable:
        # equal timestamps keep the newest-first order they arrived in.
        if sort == "oldest":
            all_results.sort(key=lambda r: str(r['row']['added_at'] or ''))
        elif sort == "name":
            all_results.sort(key=lambda r: _fold(r['row']['card_name']))

        # Now build the paginated result with glow tiers assigned
        page = all_results if limit is None else all_results[offset:offset + limit]
        result = []
        for temp in page:
            row = temp['row']
            value_eur = temp['value_eur']
            value_usd = temp['value_usd']

            images = None
            if row['images']:
                try:
                    images = json.loads(row['images'])
                except:
                    images = None
                images = _normalize_images(images, row['ptcg_id'])

            types = None
            if row['types']:
                try:
                    types = json.loads(row['types'])
                except:
                    types = None

            glow_tier = tier_map.get(row['id'], "")

            result.append({
                "id": row["id"],
                "card_id": row["card_id"],
                "user_id": row["user_id"],
                "condition": row["condition"],
                "language": row["language"],
                "quantity": row["quantity"],
                "notes": row["notes"],
                "is_reverse_holo": bool(row["is_reverse_holo"]),
                "is_first_edition": bool(row["is_first_edition"]),
                "scan_image_path": row["scan_image_path"],
                "crop_image_path": row["crop_image_path"],
                "date_acquired": row["date_acquired"],
                "added_at": row["added_at"],
                "value_eur": value_eur,
                "value_usd": value_usd,
                "glow_tier": glow_tier,
                "card": {
                    "id": row["id"],
                    "ptcg_id": row["ptcg_id"],
                    "name": row["card_name"] or "Unknown",
                    "number": row["number"],
                    "rarity": row["rarity"],
                    "set_name": row["set_name"],
                    "set": {"name": row["set_display_name"] or row["set_name"] or "", "code": row["set_code"] or (row["ptcg_id"].split("-")[0] if row["ptcg_id"] else "")},
                    "hp": row["hp"],
                    "types": types,
                    "images": images,
                } if row["card_name"] else None,
            })
        return result

    def _card_value_no_glow(self, ptcg_id, prices, row):
        """Return (value_eur, value_usd) for one collection row without glow tier calculation."""
        return _value_from_prices(prices, row['quantity'])


    def get_item(self, item_id: int, user_id: Optional[int] = None) -> Optional[Dict[str, Any]]:
        """Get a single collection item."""
        conn = self._get_conn()
        try:
            cursor = conn.cursor()
            if user_id:
                cursor.execute(
                    """SELECT ci.*, c.name as card_name, c.ptcg_id, c.number, c.rarity,
                               c.set_name, c.images, c.hp, c.types
                        FROM collection_items ci
                        LEFT JOIN cards c ON ci.card_id = c.id
                        WHERE ci.id = ? AND ci.user_id = ?""",
                    (item_id, user_id)
                )
            else:
                cursor.execute(
                    """SELECT ci.*, c.name as card_name, c.ptcg_id, c.number, c.rarity,
                               c.set_name, c.images, c.hp, c.types
                        FROM collection_items ci
                        LEFT JOIN cards c ON ci.card_id = c.id
                        WHERE ci.id = ?""",
                    (item_id,)
                )
            
            row = cursor.fetchone()
            if not row:
                return None
            
            images = None
            if row['images']:
                try:
                    images = json.loads(row['images'])
                except:
                    images = None
                images = _normalize_images(images, row['ptcg_id'])
            
            types = None
            if row['types']:
                try:
                    types = json.loads(row['types'])
                except:
                    types = None
            
            return {
                "id": row["id"],
                "card_id": row["card_id"],
                "user_id": row["user_id"],
                "condition": row["condition"],
                "language": row["language"],
                "quantity": row["quantity"],
                "notes": row["notes"],
                "is_reverse_holo": bool(row["is_reverse_holo"]),
                "is_first_edition": bool(row["is_first_edition"]),
                "scan_image_path": row["scan_image_path"],
                "crop_image_path": row["crop_image_path"],
                "date_acquired": row["date_acquired"],
                "card": {
                    "ptcg_id": row["ptcg_id"],
                    "name": row["card_name"] or "Unknown",
                    "number": row["number"],
                    "rarity": row["rarity"],
                    "set_name": row["set_name"],
                    "hp": row["hp"],
                    "types": types,
                    "images": images,
                } if row["card_name"] else None,
            }
        finally:
            conn.close()

    def delete_item(self, item_id: int, user_id: Optional[int] = None) -> bool:
        """Remove a card from the collection."""
        conn = self._get_conn()
        try:
            cursor = conn.cursor()
            if user_id:
                cursor.execute("DELETE FROM collection_items WHERE id = ? AND user_id = ?", (item_id, user_id))
            else:
                cursor.execute("DELETE FROM collection_items WHERE id = ?", (item_id,))
            conn.commit()
            return cursor.rowcount > 0
        finally:
            conn.close()

    def get_stats(self, user_id: Optional[int] = None,
                  refresh_prices: bool = True) -> Dict[str, Any]:
        """Get collection statistics.

        refresh_prices=False reads prices from the cache only. A page render
        uses that: a live price fetch can wait a minute per card when the
        price APIs fail, and the home page cannot wait for the whole
        collection.
        """
        conn = self._get_conn()
        try:
            cursor = conn.cursor()
            
            # Total items count
            if user_id:
                cursor.execute("SELECT COUNT(*) FROM collection_items WHERE user_id = ?", (user_id,))
            else:
                cursor.execute("SELECT COUNT(*) FROM collection_items")
            total_items = cursor.fetchone()[0]

            # Total cards (sum of quantities)
            if user_id:
                cursor.execute("SELECT SUM(quantity) FROM collection_items WHERE user_id = ?", (user_id,))
            else:
                cursor.execute("SELECT SUM(quantity) FROM collection_items")
            total_cards = cursor.fetchone()[0] or 0

            # Unique cards count
            if user_id:
                cursor.execute("SELECT COUNT(DISTINCT card_id) FROM collection_items WHERE user_id = ?", (user_id,))
            else:
                cursor.execute("SELECT COUNT(DISTINCT card_id) FROM collection_items")
            unique_cards = cursor.fetchone()[0] or 0

            # By set (scoped to this user: without the filter every user saw
            # global set counts while the totals above were per-user)
            if user_id:
                cursor.execute("""
                    SELECT s.name, COUNT(ci.id)
                    FROM collection_items ci
                    JOIN cards c ON ci.card_id = c.id
                    JOIN sets s ON c.set_id = s.id
                    WHERE ci.user_id = ?
                    GROUP BY s.name
                """, (user_id,))
            else:
                cursor.execute("""
                    SELECT s.name, COUNT(ci.id)
                    FROM collection_items ci
                    JOIN cards c ON ci.card_id = c.id
                    JOIN sets s ON c.set_id = s.id
                    GROUP BY s.name
                """)
            by_set = [{"set": row[0] or "Unknown", "count": row[1]} for row in cursor.fetchall()]

            # Collection value - fetch prices for each unique card in collection
            total_value_eur = 0.0
            total_value_usd = 0.0
            top_cards = []  # List of (card_name, ptcg_id, quantity, value_eur, value_usd)
            
            if user_id:
                cursor.execute("""
                    SELECT c.ptcg_id, c.name, ci.quantity
                    FROM collection_items ci
                    JOIN cards c ON ci.card_id = c.id
                    WHERE ci.user_id = ?
                """, (user_id,))
            else:
                cursor.execute("""
                    SELECT c.ptcg_id, c.name, ci.quantity
                    FROM collection_items ci
                    JOIN cards c ON ci.card_id = c.id
                """)
            
            items = cursor.fetchall()
            
            # Fetch prices for each card (with simple in-memory cache for this request)
            price_cache = {}
            for ptcg_id, name, quantity in items:
                if ptcg_id in price_cache:
                    prices = price_cache[ptcg_id]
                else:
                    prices = self._fetch_card_prices(ptcg_id, refresh=refresh_prices)
                    price_cache[ptcg_id] = prices
                
                value_eur, value_usd = _value_from_prices(prices, quantity)
                total_value_eur += value_eur
                total_value_usd += value_usd
                
                if value_eur > 0 or value_usd > 0:
                    top_cards.append({
                        "name": name,
                        "ptcg_id": ptcg_id,
                        "quantity": quantity,
                        "value_eur": round(value_eur, 2),
                        "value_usd": round(value_usd, 2)
                    })
            
            # Sort top cards by value (EUR preferred)
            top_cards.sort(key=lambda x: max(x["value_eur"], x["value_usd"]), reverse=True)
            top_cards = top_cards[:10]  # Top 10

            return {
                "total_items": total_items,
                "total_cards": total_cards,
                "unique_cards": unique_cards,
                "by_set": by_set,
                "total_value_eur": round(total_value_eur, 2),
                "total_value_usd": round(total_value_usd, 2),
                "top_cards": top_cards,
            }
        finally:
            conn.close()

    def _fetch_card_prices(self, ptcg_id: str,
                           refresh: bool = True) -> Optional[Dict[str, Any]]:
        """Fetch prices via the persistent cache (24h fresh window,
        stale-cache fallback when the API fails or rate-limits).

        refresh=False never touches the network: it returns the cached
        prices, or None when the card has none.
        """
        try:
            if not refresh:
                from services.price_cache import get_cached_prices
                return get_cached_prices(ptcg_id)
            from services.price_cache import get_prices_cached
            return get_prices_cached(ptcg_id)
        except Exception as e:
            logger.debug(f"Price fetch failed for {ptcg_id}: {e}")
            return None

    def get_or_create_card(self, card_id: str, name: str, set_code: str,
                           set_name: str = "", number: str = "", rarity: str = "",
                           hp: int = 0, types: List[str] = None,
                           image_url: str = "") -> Optional[int]:
        """Find or create a card in the database from TCGdex data."""
        conn = self._get_conn()
        try:
            cursor = conn.cursor()
            
            # Check if card exists
            cursor.execute("SELECT id FROM cards WHERE ptcg_id = ?", (card_id,))
            existing = cursor.fetchone()
            if existing:
                return existing[0]

            # Find or create set
            cursor.execute("SELECT id FROM sets WHERE ptcg_id = ?", (set_code,))
            set_row = cursor.fetchone()
            if set_row:
                set_id = set_row[0]
            else:
                cursor.execute("INSERT INTO sets (ptcg_id, name, series, total_cards) VALUES (?, ?, ?, ?)",
                             (set_code, set_name, "", 0))
                set_id = cursor.lastrowid

            # Create card
            cursor.execute("""INSERT INTO cards 
                           (ptcg_id, name, number, rarity, set_id, hp, types, artist, rarity_code, images, legal, set_name)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                          (card_id, name, number, rarity, set_id, str(hp) if hp else None,
                           json.dumps(types or []), "", "", json.dumps({"small": image_url, "large": image_url}) if image_url else None,
                           json.dumps({}), set_name))
            conn.commit()
            return cursor.lastrowid
        except Exception as e:
            conn.rollback()
            logger.error(f"Error creating card: {e}")
            return None
        finally:
            conn.close()

    # ==================== Binder Methods ====================
    
    def create_binder(self, name: str, description: str, user_id: int) -> Dict[str, Any]:
        """Create a new binder for the user."""
        conn = self._get_conn()
        try:
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO binders (name, description, user_id, is_active) VALUES (?, ?, ?, ?)",
                (name, description, user_id, True)
            )
            binder_id = cursor.lastrowid
            conn.commit()
            return self.get_binder(binder_id, user_id)
        except Exception as e:
            conn.rollback()
            logger.error(f"Create binder error: {e}")
            raise
        finally:
            conn.close()

    def get_binders(self, user_id: int) -> List[Dict[str, Any]]:
        """Get all binders for a user with item counts (single query)."""
        conn = self._get_conn()
        try:
            cursor = conn.cursor()
            cursor.execute(
                """
                SELECT b.*, COUNT(bi.id) as item_count
                FROM binders b
                LEFT JOIN binder_items bi ON b.id = bi.binder_id
                WHERE b.user_id = ?
                GROUP BY b.id
                ORDER BY b.created_at DESC
                """,
                (user_id,)
            )
            binders = cursor.fetchall()
            
            result = []
            for binder in binders:
                result.append({
                    "id": binder["id"],
                    "name": binder["name"],
                    "description": binder["description"],
                    "user_id": binder["user_id"],
                    "is_active": bool(binder["is_active"]),
                    "created_at": binder["created_at"],
                    "updated_at": binder["updated_at"],
                    "item_count": binder["item_count"],
                    "items": []
                })
            return result
        finally:
            conn.close()

    def get_binder(self, binder_id: int, user_id: int) -> Optional[Dict[str, Any]]:
        """Get a specific binder with its items."""
        conn = self._get_conn()
        try:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT * FROM binders WHERE id = ? AND user_id = ?",
                (binder_id, user_id)
            )
            binder = cursor.fetchone()
            if not binder:
                return None
            
            cursor.execute(
                """SELECT bi.*, c.name as card_name, ci.condition
                   FROM binder_items bi
                   JOIN collection_items ci ON bi.collection_item_id = ci.id
                   JOIN cards c ON ci.card_id = c.id
                   WHERE bi.binder_id = ?
                   ORDER BY bi.position""",
                (binder_id,)
            )
            items = cursor.fetchall()
            
            item_list = []
            for item in items:
                item_list.append({
                    "id": item["id"],
                    "collection_item_id": item["collection_item_id"],
                    "position": item["position"],
                    "card_name": item["card_name"],
                    "condition": item["condition"],
                })
            
            return {
                "id": binder["id"],
                "name": binder["name"],
                "description": binder["description"],
                "user_id": binder["user_id"],
                "is_active": bool(binder["is_active"]),
                "created_at": binder["created_at"],
                "updated_at": binder["updated_at"],
                "item_count": len(item_list),
                "items": item_list
            }
        finally:
            conn.close()

    def update_binder(self, binder_id: int, user_id: int, name: Optional[str] = None,
                      description: Optional[str] = None, item_ids: Optional[List[int]] = None) -> Optional[Dict[str, Any]]:
        """Update a binder (name, description, or items)."""
        conn = self._get_conn()
        try:
            cursor = conn.cursor()
            
            # Get binder
            cursor.execute(
                "SELECT * FROM binders WHERE id = ? AND user_id = ?",
                (binder_id, user_id)
            )
            binder = cursor.fetchone()
            if not binder:
                return None
            
            # Update fields
            if name is not None:
                cursor.execute("UPDATE binders SET name = ? WHERE id = ?", (name, binder_id))
            if description is not None:
                cursor.execute("UPDATE binders SET description = ? WHERE id = ?", (description, binder_id))
            cursor.execute("UPDATE binders SET updated_at = ? WHERE id = ?", 
                          (datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S'), binder_id))
            
            if item_ids is not None:
                # Clear existing items
                cursor.execute("DELETE FROM binder_items WHERE binder_id = ?", (binder_id,))
                
                # Add new items
                for idx, item_id in enumerate(item_ids):
                    cursor.execute(
                        "SELECT id FROM collection_items WHERE id = ? AND user_id = ?",
                        (item_id, user_id)
                    )
                    if cursor.fetchone():
                        cursor.execute(
                            "INSERT INTO binder_items (binder_id, collection_item_id, position) VALUES (?, ?, ?)",
                            (binder_id, item_id, idx)
                        )
            
            conn.commit()
            return self.get_binder(binder_id, user_id)
        except Exception as e:
            conn.rollback()
            logger.error(f"Update binder error: {e}")
            raise
        finally:
            conn.close()

    def delete_binder(self, binder_id: int, user_id: int) -> bool:
        """Delete a binder."""
        conn = self._get_conn()
        try:
            cursor = conn.cursor()
            cursor.execute(
                "DELETE FROM binder_items WHERE binder_id = ?",
                (binder_id,)
            )
            cursor.execute(
                "DELETE FROM binders WHERE id = ? AND user_id = ?",
                (binder_id, user_id)
            )
            conn.commit()
            return cursor.rowcount > 0
        except Exception as e:
            conn.rollback()
            logger.error(f"Delete binder error: {e}")
            raise
        finally:
            conn.close()