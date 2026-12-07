from pathlib import Path
import hashlib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import average_precision_score
from experiments.metrics import assess


def evaluate(directory):
    paths = {
        name: next(Path(directory).rglob(f"elliptic_txs_{name}.csv"))
        for name in ("features", "classes", "edgelist")
    }
    data = pd.read_csv(paths["features"], header=None, dtype=np.float64)
    ids = data.pop(0).astype("int64").to_numpy()
    steps = data.pop(1).astype(int).to_numpy()
    # The first 94 local fields include time step. Discard the 72 supplied aggregate fields.
    local = data.iloc[:, :93].to_numpy(dtype="float32")
    assert local.shape == (203769, 93) and data.shape[1] == 165
    ix = pd.Index(ids)
    edges = pd.read_csv(paths["edgelist"]).to_numpy()
    src, dst = ix.get_indexer(edges[:, 0]), ix.get_indexer(edges[:, 1])
    assert min(src.min(), dst.min()) >= 0
    # A spent parent output precedes the spending transaction even within a coarse time bin.
    valid = steps[src] <= steps[dst]
    src, dst = src[valid], dst[valid]
    degree = np.bincount(dst, minlength=len(ids))
    neighbor = np.zeros_like(local)
    np.add.at(neighbor, dst, local[src])
    neighbor /= np.maximum(degree, 1)[:, None]
    classes = (
        pd.read_csv(paths["classes"], index_col=0)["class"]
        .astype(str)
        .map({"1": 1, "2": 0, "unknown": -1})
    )
    y = classes.loc[ids].to_numpy()
    train = (steps <= 29) & (y >= 0)
    val = (steps >= 30) & (steps <= 34) & (y >= 0)
    test = steps >= 35
    result = {
        "dataset": "Elliptic Bitcoin",
        "version": sklearn.__version__,
        "nodes": len(ids),
        "edges": len(edges),
        "split": "1–29 train, 30–34 validation, 35–49 test",
        "input_sha256": {k: hashfile(p) for k, p in paths.items()},
        "edge_assumption": "Directed input transaction is available at spend time. Label availability dates unknown.",
    }
    ref = None
    for name, x in [
        ("local", local),
        ("causal_graph", np.column_stack((local, neighbor, np.log1p(degree)))),
    ]:
        best = None
        for leaves in (7, 15):
            model = HistGradientBoostingClassifier(
                max_leaf_nodes=leaves,
                max_iter=65,
                early_stopping=False,
                random_state=19,
            )
            model.fit(x[train], y[train])
            ap = average_precision_score(y[val], model.predict_proba(x[val])[:, 1])
            if best is None or ap > best[0]:
                best = (ap, leaves, model)
        score = best[2].predict_proba(x[test])[:, 1]
        metrics, ref = assess(ids[test], y[test], score, ref)
        result[name] = {**metrics, "validation_ap": float(best[0]), "leaves": best[1]}
    return result


def hashfile(path):
    with open(path, "rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()
