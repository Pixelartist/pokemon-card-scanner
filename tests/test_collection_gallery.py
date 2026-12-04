"""Focused tests for the gallery's server-side search and sort.

They cover the two query parameters the card gallery depends on: `/api/collection`
`q` (card name, set name, card number) and `sort` (newest, oldest, name). Both
were accepted and silently ignored for a while — the grid showed every card,
newest first, whatever was typed or picked — so these tests pin the behaviour a
broken wiring would lose, including that pages are cut from one globally ordered
list instead of being sorted page by page.

Run with:  python -m pytest tests/test_collection_gallery.py -q
"""
import os
import sys
import tempfile

import pytest

SRC_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src")
sys.path.insert(0, SRC_DIR)

# Same scratch-DB pattern as test_smoke.py: point the DB away from data/ before
# api.main is imported, because the path is resolved at import time.
os.environ.setdefault("DATA_DIR", tempfile.mkdtemp(prefix="pcs-gallery-"))

# (ptcg_id, name, number, set_name, added_at) — inserted so that neither the
# insertion order nor alphabetical order is "newest".
CARDS = [
    ("gv-1", "Delta", "004", "Violet Set", "2026-01-04 10:00:00"),
    ("gv-2", "Alpha", "001", "Violet Set", "2026-01-03 10:00:00"),
    ("gv-3", "Charlie", "003", "Crimson Set", "2026-01-02 10:00:00"),
    ("gv-4", "Bravo", "002", "Crimson Set", "2026-01-01 10:00:00"),
]

# German umlauts at the start of a name must sort with their base letter, and ß
# with "ss", instead of landing after Z the way a plain lower() puts them.
GERMAN_CARDS = [
    ("gv-5", "Über", "005", "German Set", "2026-01-08 10:00:00"),
    ("gv-6", "Ulm", "006", "German Set", "2026-01-07 10:00:00"),
    ("gv-7", "Äpfel", "007", "German Set", "2026-01-06 10:00:00"),
    ("gv-8", "Ahorn", "008", "German Set", "2026-01-05 10:00:00"),
    ("gv-9", "Öl", "009", "German Set", "2026-01-04 10:00:00"),
    ("gv-10", "Orange", "010", "German Set", "2026-01-03 10:00:00"),
    ("gv-11", "Straße", "011", "German Set", "2026-01-02 10:00:00"),
    ("gv-12", "Zebra", "012", "German Set", "2026-01-01 10:00:00"),
]


@pytest.fixture(autouse=True)
def _offline_prices(monkeypatch):
    """Keep the endpoint off the network: prices are irrelevant to filtering."""
    import services.price_cache

    monkeypatch.setattr(services.price_cache, "get_prices_cached", lambda card_id: None)


def _db():
    from api.models.database import get_db_connection

    return get_db_connection()


def _insert_cards(user_id, cards):
    """Give `user_id` a collection item for each (ptcg_id, name, ...) row."""
    conn = _db()
    cursor = conn.cursor()
    for ptcg_id, name, number, set_name, added_at in cards:
        cursor.execute(
            "INSERT INTO cards (ptcg_id, name, number, set_name) VALUES (?, ?, ?, ?)",
            (ptcg_id, name, number, set_name),
        )
        cursor.execute(
            "INSERT INTO collection_items (card_id, user_id, added_at) VALUES (?, ?, ?)",
            (cursor.lastrowid, user_id, added_at),
        )
    conn.commit()
    conn.close()


def _delete_cards(cards):
    """Remove the items and cards added by `_insert_cards`; nothing else."""
    ids = [(card[0],) for card in cards]
    conn = _db()
    conn.executemany(
        "DELETE FROM collection_items WHERE card_id IN "
        "(SELECT id FROM cards WHERE ptcg_id = ?)",
        ids,
    )
    conn.executemany("DELETE FROM cards WHERE ptcg_id = ?", ids)
    conn.commit()
    conn.close()


class Gallery:
    """A TestClient signed in as one user, plus that user's id."""

    def __init__(self, client, user_id):
        self.client = client
        self.user_id = user_id


@pytest.fixture(scope="module")
def gallery():
    """A client whose user owns the four cards above."""
    from fastapi.testclient import TestClient

    from api.main import app, get_current_user

    conn = _db()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO users (username, email, hashed_password) VALUES (?, ?, ?)",
        ("gallery-test", "gallery-test@example.invalid", "x"),
    )
    user_id = cursor.lastrowid
    conn.commit()
    conn.close()
    _insert_cards(user_id, CARDS)

    class _User:
        # The endpoint only reads .id, so no auth round-trip is needed here.
        id = user_id

    app.dependency_overrides[get_current_user] = lambda: _User()
    try:
        yield Gallery(TestClient(app), user_id)
    finally:
        # Leave the DB exactly as found, cards included: the gv- prefix keeps
        # this from touching anything a real collection could own.
        app.dependency_overrides.pop(get_current_user, None)
        conn = _db()
        conn.execute("DELETE FROM collection_items WHERE user_id = ?", (user_id,))
        conn.execute("DELETE FROM users WHERE id = ?", (user_id,))
        conn.commit()
        conn.close()
        _delete_cards(CARDS)


@pytest.fixture
def german_cards(gallery):
    """Add the umlaut cards to the same user for one test, then take them away."""
    _insert_cards(gallery.user_id, GERMAN_CARDS)
    yield
    _delete_cards(GERMAN_CARDS)


def names(gallery, **params):
    """Card names from /api/collection in the order the grid would render them."""
    response = gallery.client.get("/api/collection", params=params)
    assert response.status_code == 200, response.text
    return [item["card"]["name"] for item in response.json()["items"]]


def test_newest_is_the_default_order(gallery):
    assert names(gallery) == ["Delta", "Alpha", "Charlie", "Bravo"]


def test_q_matches_card_name(gallery):
    assert names(gallery, q="alpha") == ["Alpha"]
    assert names(gallery, q="LPH") == ["Alpha"]  # substring, case-insensitive


def test_q_matches_set_name(gallery):
    # Both Crimson cards, still newest first.
    assert names(gallery, q="crimson") == ["Charlie", "Bravo"]


def test_q_matches_card_number(gallery):
    assert names(gallery, q="002") == ["Bravo"]


def test_q_without_a_match_returns_nothing(gallery):
    assert names(gallery, q="mewtwo") == []


def test_blank_q_does_not_filter(gallery):
    assert names(gallery, q="   ") == ["Delta", "Alpha", "Charlie", "Bravo"]


def test_sort_oldest_first(gallery):
    assert names(gallery, sort="oldest") == ["Bravo", "Charlie", "Alpha", "Delta"]


def test_sort_by_name(gallery):
    assert names(gallery, sort="name") == ["Alpha", "Bravo", "Charlie", "Delta"]


def test_unknown_sort_falls_back_to_newest(gallery):
    assert names(gallery, sort="bogus") == ["Delta", "Alpha", "Charlie", "Bravo"]


def test_pages_are_cut_from_one_globally_sorted_list(gallery):
    """Sorting per page would re-order each slice and repeat/skip cards.

    Newest-first order is Delta, Alpha, Charlie, Bravo, so a page-local name sort
    would make page 1 start with Charlie. The global order must win.
    """
    assert names(gallery, sort="name", limit=2, offset=0) == ["Alpha", "Bravo"]
    assert names(gallery, sort="name", limit=2, offset=2) == ["Charlie", "Delta"]
    assert names(gallery, sort="oldest", limit=2, offset=0) == ["Bravo", "Charlie"]


def test_search_and_sort_combine(gallery):
    assert names(gallery, q="crimson", sort="name") == ["Bravo", "Charlie"]
    assert names(gallery, q="violet", sort="oldest") == ["Alpha", "Delta"]


def test_q_ignores_umlauts_like_the_name_sort(gallery, german_cards):
    """Same folding as "By Name", so a typed umlaut is not required to find a card."""
    assert names(gallery, q="uber") == ["Über"]
    assert names(gallery, q="apfel") == ["Äpfel"]
    assert names(gallery, q="strasse") == ["Straße"]
    assert names(gallery, q="Über") == ["Über"]  # typing the umlaut still works


def test_sort_by_name_orders_german_umlauts_with_their_base_letter(gallery, german_cards):
    """lower() would put Ä, Ö and Ü after Zebra; German collation files them under A, O, U.

    Scoped to the German set so the user's other four cards stay out of the way.
    """
    assert names(gallery, q="german", sort="name") == [
        "Ahorn",
        "Äpfel",
        "Öl",
        "Orange",
        "Straße",
        "Über",
        "Ulm",
        "Zebra",
    ]
