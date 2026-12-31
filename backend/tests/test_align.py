from app.services.transcription import align


def words(*items):
    return [{"text": t, "start": s, "end": e} for t, s, e in items]


def test_merge_matches_by_text_not_position():
    ours = words(("Hello,", 0.0, 0.5), ("it", 0.5, 0.7), ("is", 0.7, 0.9), ("2026", 0.9, 1.5), ("now.", 1.5, 2.0))
    theirs = [{"word": "Hello", "start": 0.1, "end": 0.45}, {"word": "it", "start": 0.55, "end": 0.66},
              {"word": "2026"}, {"word": "now.", "start": 1.55, "end": 1.9}]  # "is" skipped, a number untimed
    assert align.merge(ours, theirs, 2.0) == 3
    assert [(w["start"], w["end"]) for w in ours] == [(0.1, 0.45), (0.55, 0.66), (0.7, 0.9), (0.9, 1.5), (1.55, 1.9)]


def test_merge_ignores_impossible_times():
    ours = words(("a", 1.0, 1.2))
    assert align.merge(ours, [{"word": "a", "start": 50, "end": 51}], 2.0) == 0
    assert ours[0]["start"] == 1.0
