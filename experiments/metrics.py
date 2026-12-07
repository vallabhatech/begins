import math
import numpy as np


def assess(ids, labels, scores, reference=None):
    """Rank all candidates. Only known labels enter precision denominators."""
    ids, labels, scores = map(np.asarray, (ids, labels, scores))
    order = np.lexsort((ids, -scores))
    result = {
        "population": len(ids),
        "known_positive": int((labels == 1).sum()),
        "unknown": int((labels < 0).sum()),
    }
    for k in (20, 50):
        group = labels[order[:k]]
        known = group[group >= 0]
        result[f"top_{k}"] = {
            "reviewed": len(group),
            "known": len(known),
            "illicit": int((group == 1).sum()),
            "precision_among_known": float(known.mean()) if len(known) else None,
            "confirmed_yield": float((group == 1).mean()) if len(group) else None,
        }
    budget = math.ceil(len(ids) * 0.05)
    ranked = labels[order[:budget]]
    positives = int((labels == 1).sum())
    result["recall_at_5pct"] = (
        float((ranked == 1).sum() / positives) if positives else None
    )
    result["five_percent_budget"] = budget
    rank = np.empty(len(ids), int)
    rank[order] = np.arange(1, len(ids) + 1)

    def example(i):
        return {
            "id": str(ids[i]),
            "score": float(scores[i]),
            "rank": int(rank[i]),
            "reference_rank": int(reference[i]) if reference is not None else None,
        }

    result["known_false_positives"] = [
        example(i) for i in order[:budget] if labels[i] == 0
    ][:2]
    degraded = [
        i
        for i in order[budget:]
        if labels[i] == 1 and reference is not None and rank[i] > reference[i]
    ]
    result["degraded_miss"] = (
        example(max(degraded, key=lambda i: rank[i] - reference[i]))
        if degraded
        else None
    )
    return result, rank
