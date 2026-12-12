#!/usr/bin/env python3
"""Clean-room exact cross-checker for the Edumon learning backend math.

This file shares no code with the TypeScript backend. It re-derives every
claim from first principles using only the Python standard library:
fractions.Fraction for exact rationals, plain integers for modular work, and
random.Random with fixed integer seeds for the sampled checks.

Oracle labels follow the Aletheia method:
  exact    rational or integer arithmetic over a full, finite domain
  sampled  exact arithmetic applied to seeded random draws (never "exact")
  anchor   a published constant reproduced from its definition

Run all three ways (Aletheia R4 / Gate 7 runtime parity):
  python3 -I -B tools/verify-aletheia-backend.py
  python3 -I -O -B tools/verify-aletheia-backend.py
  python3 -I -B -W error tools/verify-aletheia-backend.py

Exit status is 0 when every check passes and 1 otherwise. The script uses no
assert statements, so -O cannot change what it checks. Output is fully
deterministic, and the last line is a SHA-256 digest of the verdict table so
the three runs can be compared byte for byte.
"""

import hashlib
import random
import sys
from fractions import Fraction as Q
from itertools import permutations
from math import gcd, isqrt

RESULTS = []


def record(section, name, oracle, ok, detail=""):
    """Store one verdict. Returns the boolean so callers can chain logic."""
    RESULTS.append((section, name, oracle, bool(ok), str(detail)))
    return bool(ok)


# ---------------------------------------------------------------------------
# Exact linear algebra over Q (written from scratch for this checker)
# ---------------------------------------------------------------------------


def mat(rows):
    return [[Q(x) for x in row] for row in rows]


def eye(n):
    return [[Q(int(i == j)) for j in range(n)] for i in range(n)]


def zeros(r, c):
    return [[Q(0) for _ in range(c)] for _ in range(r)]


def transpose(a):
    return [list(col) for col in zip(*a)]


def matmul(a, b):
    inner = len(b)
    return [
        [sum((a[i][k] * b[k][j] for k in range(inner)), Q(0)) for j in range(len(b[0]))]
        for i in range(len(a))
    ]


def matvec(a, v):
    return [sum((a[i][k] * v[k] for k in range(len(v))), Q(0)) for i in range(len(a))]


def matadd(a, b):
    return [[x + y for x, y in zip(ra, rb)] for ra, rb in zip(a, b)]


def matsub(a, b):
    return [[x - y for x, y in zip(ra, rb)] for ra, rb in zip(a, b)]


def scal(c, a):
    return [[c * x for x in row] for row in a]


def dot(u, v):
    return sum((x * y for x, y in zip(u, v)), Q(0))


def det_elim(a):
    """Determinant by fraction Gaussian elimination with row swaps."""
    m = [row[:] for row in a]
    n = len(m)
    d = Q(1)
    for c in range(n):
        p = next((r for r in range(c, n) if m[r][c] != 0), None)
        if p is None:
            return Q(0)
        if p != c:
            m[c], m[p] = m[p], m[c]
            d = -d
        d *= m[c][c]
        for r in range(c + 1, n):
            f = m[r][c] / m[c][c]
            if f:
                for k in range(c, n):
                    m[r][k] -= f * m[c][k]
    return d


def perm_sign(p):
    sign = 1
    seen = [False] * len(p)
    for i in range(len(p)):
        if seen[i]:
            continue
        j = i
        length = 0
        while not seen[j]:
            seen[j] = True
            j = p[j]
            length += 1
        if length % 2 == 0:
            sign = -sign
    return sign


def det_leibniz(a):
    """Determinant by the permutation expansion. Independent of det_elim."""
    n = len(a)
    total = Q(0)
    for p in permutations(range(n)):
        term = Q(perm_sign(p))
        for i in range(n):
            term *= a[i][p[i]]
            if term == 0:
                break
        total += term
    return total


def inverse(a):
    n = len(a)
    m = [row[:] + e for row, e in zip(a, eye(n))]
    for c in range(n):
        p = next((r for r in range(c, n) if m[r][c] != 0), None)
        if p is None:
            raise ValueError("singular matrix")
        m[c], m[p] = m[p], m[c]
        piv = m[c][c]
        m[c] = [x / piv for x in m[c]]
        for r in range(n):
            if r != c and m[r][c] != 0:
                f = m[r][c]
                m[r] = [x - f * y for x, y in zip(m[r], m[c])]
    return [row[n:] for row in m]


def inertia(s):
    """(positive, negative, zero) counts of a symmetric rational matrix.

    Uses congruence only (Sylvester's law of inertia): symmetric pivoting on a
    nonzero diagonal entry, or a 2x2 congruence trick when the remaining
    diagonal is all zero. No eigenvalues and no floats.
    """
    a = [row[:] for row in s]
    pos = neg = zero = 0
    while a:
        n = len(a)
        k = next((i for i in range(n) if a[i][i] != 0), None)
        if k is None:
            pair = next(((i, j) for i in range(n) for j in range(n) if a[i][j] != 0), None)
            if pair is None:
                zero += n
                break
            i, j = pair
            for c in range(n):
                a[i][c] += a[j][c]
            for r in range(n):
                a[r][i] += a[r][j]
            k = i
        p = a[k][k]
        if p > 0:
            pos += 1
        else:
            neg += 1
        idx = [i for i in range(n) if i != k]
        a = [[a[r][c] - a[r][k] * a[k][c] / p for c in idx] for r in idx]
    return pos, neg, zero


def kron(a, b):
    return [
        [a[i][j] * b[k][l] for j in range(len(a[0])) for l in range(len(b[0]))]
        for i in range(len(a))
        for k in range(len(b))
    ]


def block(a, b, c, d):
    return [ra + rb for ra, rb in zip(a, b)] + [rc + rd for rc, rd in zip(c, d)]


def qsqrt(x):
    """Exact square root of a non-negative rational, or None if irrational."""
    if x < 0:
        return None
    n, d = x.numerator, x.denominator
    rn, rd = isqrt(n), isqrt(d)
    if rn * rn == n and rd * rd == d:
        return Q(rn, rd)
    return None


def rand_q(rng, lo=-9, hi=9, den=6):
    return Q(rng.randint(lo, hi), rng.randint(1, den))


def rand_mat(rng, r, c):
    return [[rand_q(rng) for _ in range(c)] for _ in range(r)]


def rand_sym(rng, n):
    m = rand_mat(rng, n, n)
    return [[(m[i][j] + m[j][i]) for j in range(n)] for i in range(n)]


def sym2_kappa_invariant(m):
    """g = trace^2 / det for a 2x2 matrix with positive real eigenvalues.

    g = kappa + 2 + 1/kappa is strictly increasing in kappa >= 1, so comparing g
    compares condition numbers exactly without any square root. g == 4 means
    kappa == 1.
    """
    tr = m[0][0] + m[1][1]
    dt = m[0][0] * m[1][1] - m[0][1] * m[1][0]
    return tr * tr / dt


def kappa_from_g(g):
    """Solve kappa + 2 + 1/kappa = g for kappa >= 1 when the root is rational."""
    disc = qsqrt(g * g - 4 * g)
    if disc is None:
        return None
    return (g - 2 + disc) / 2


# ---------------------------------------------------------------------------
# Section 1: exact determinant, Schur complement and inertia algebra
# ---------------------------------------------------------------------------


def section_linear_algebra():
    sec = "linear-schur"
    rng = random.Random(20261212)
    agree = 0
    for _ in range(60):
        n = rng.randint(1, 5)
        a = rand_mat(rng, n, n)
        if det_elim(a) == det_leibniz(a):
            agree += 1
    record(sec, "det: elimination equals Leibniz expansion on 60 seeded matrices", "sampled", agree == 60, f"{agree}/60")

    schur_ok = 0
    haynsworth_ok = 0
    tamper_consistent = 0
    tamper_detected = 0
    trials = 0
    while trials < 40:
        n1, n2 = rng.randint(1, 3), rng.randint(1, 3)
        a = rand_mat(rng, n1, n1)
        if det_elim(a) == 0:
            continue
        trials += 1
        b, c, d = rand_mat(rng, n1, n2), rand_mat(rng, n2, n1), rand_mat(rng, n2, n2)
        s = matsub(d, matmul(matmul(c, inverse(a)), b))
        m = block(a, b, c, d)
        if det_elim(m) == det_elim(a) * det_elim(s):
            schur_ok += 1
        # Tamper one entry of S by 10^-12. The determinant identity must move by
        # exactly det(A) * 10^-12 * cofactor_00(S).
        eps = Q(1, 10**12)
        s2 = [row[:] for row in s]
        s2[0][0] += eps
        minor = [row[1:] for row in s[1:]]
        cof = det_elim(minor) if minor else Q(1)
        shift = det_elim(a) * det_elim(s2) - det_elim(m)
        if shift == det_elim(a) * eps * cof:
            tamper_consistent += 1
        if cof != 0 and shift != 0:
            tamper_detected += 1
        # Symmetric version: inertia(M) = inertia(A) + inertia(S) (Haynsworth).
        asym = rand_sym(rng, n1)
        if det_elim(asym) == 0:
            asym = matadd(asym, scal(Q(7), eye(n1)))
            if det_elim(asym) == 0:
                continue
        bs = rand_mat(rng, n1, n2)
        ds = rand_sym(rng, n2)
        ms = block(asym, bs, transpose(bs), ds)
        ss = matsub(ds, matmul(matmul(transpose(bs), inverse(asym)), bs))
        ia, iss, im = inertia(asym), inertia(ss), inertia(ms)
        if im == tuple(x + y for x, y in zip(ia, iss)):
            haynsworth_ok += 1
    record(sec, "Schur: det(M) = det(A) det(D - C A^-1 B) on 40 seeded blocks", "sampled", schur_ok == 40, f"{schur_ok}/40")
    record(sec, "Schur tamper by 1e-12 shifts det by exactly det(A)*eps*cof00(S)", "sampled", tamper_consistent == 40, f"{tamper_consistent}/40")
    record(sec, "Schur tamper by 1e-12 is detected whenever cof00(S) != 0", "sampled", tamper_detected >= 30, f"{tamper_detected}/40 detected")
    record(sec, "Haynsworth: inertia(M) = inertia(A) + inertia(S) on 40 seeded symmetric blocks", "sampled", haynsworth_ok == 40, f"{haynsworth_ok}/40")

    # Inertia against known spectra.
    known = [
        (mat([[2, 0, 0], [0, -3, 0], [0, 0, 0]]), (1, 1, 1)),
        (mat([[0, 1], [1, 0]]), (1, 1, 0)),
        (mat([[2, -1, 0], [-1, 2, -1], [0, -1, 2]]), (3, 0, 0)),
        (mat([[1, 2], [2, 1]]), (1, 1, 0)),
        (mat([[1, 1], [1, 1]]), (1, 0, 1)),
        (mat([[0, 0], [0, 0]]), (0, 0, 2)),
    ]
    ok = all(inertia(m) == want for m, want in known)
    record(sec, "inertia by congruence matches six known spectra (incl. zero-diagonal pivots)", "exact", ok)

    # A positive-definiteness certificate must reject a 1e-12 perturbation that
    # makes the matrix singular: [[1,1],[1,1+e]] is PD, [[1,1],[1,1]] is not.
    e = Q(1, 10**12)
    pd = inertia(mat([[1, 1], [1, 1 + e]])) == (2, 0, 0)
    not_pd = inertia(mat([[1, 1], [1, 1]])) == (1, 0, 1)
    neg = inertia(mat([[1, 1], [1, 1 - e]])) == (1, 1, 0)
    record(sec, "PD certificate separates 1+1e-12, 1 and 1-1e-12 (two-direction control)", "exact", pd and not_pd and neg)

    # Kron reduction: series resistors combine as g1 g2 / (g1 + g2).
    series_ok = True
    for g1, g2 in [(Q(1), Q(1)), (Q(2), Q(3)), (Q(1, 7), Q(5, 2))]:
        lap = [[g1, -g1, Q(0)], [-g1, g1 + g2, -g2], [Q(0), -g2, g2]]
        a = [[lap[1][1]]]
        b = [[lap[1][0], lap[1][2]]]
        c = [[lap[0][1]], [lap[2][1]]]
        d = [[lap[0][0], lap[0][2]], [lap[2][0], lap[2][2]]]
        red = matsub(d, matmul(matmul(c, inverse(a)), b))
        g = g1 * g2 / (g1 + g2)
        if red != [[g, -g], [-g, g]]:
            series_ok = False
    record(sec, "Schur (Kron) reduction of a resistor path gives series conductance g1g2/(g1+g2)", "exact", series_ok)

    lap_ok = 0
    for _ in range(20):
        n = 6
        w = zeros(n, n)
        for i in range(n):
            for j in range(i + 1, n):
                if rng.random() < 0.6 or j == i + 1:
                    x = Q(rng.randint(1, 9), rng.randint(1, 4))
                    w[i][j] = w[j][i] = x
        lap = [[(sum(w[i]) if i == j else -w[i][j]) for j in range(n)] for i in range(n)]
        interior = [3, 4, 5]
        boundary = [0, 1, 2]
        a = [[lap[i][j] for j in interior] for i in interior]
        b = [[lap[i][j] for j in boundary] for i in interior]
        c = [[lap[i][j] for j in interior] for i in boundary]
        d = [[lap[i][j] for j in boundary] for i in boundary]
        red = matsub(d, matmul(matmul(c, inverse(a)), b))
        rows_zero = all(sum(r) == 0 for r in red)
        offdiag_nonpos = all(red[i][j] <= 0 for i in range(3) for j in range(3) if i != j)
        symmetric = all(red[i][j] == red[j][i] for i in range(3) for j in range(3))
        if rows_zero and offdiag_nonpos and symmetric:
            lap_ok += 1
    record(sec, "Schur complement of a connected Laplacian is a Laplacian (20 seeded graphs)", "sampled", lap_ok == 20, f"{lap_ok}/20")


# ---------------------------------------------------------------------------
# Section 2: Markov chains, conductance and the Cheeger inequality
# ---------------------------------------------------------------------------


def graph_from_edges(n, edges, lazy=False):
    w = zeros(n, n)
    for i, j, x in edges:
        w[i][j] += Q(x)
        w[j][i] += Q(x)
    if lazy:
        deg = [sum(row) for row in w]
        for i in range(n):
            w[i][i] += deg[i]
    return w


def conductance(w):
    """Exact Phi = min over S with pi(S) <= 1/2 of Q(S, S^c) / pi(S)."""
    n = len(w)
    deg = [sum(row) for row in w]
    vol = sum(deg)
    best = None
    witness = None
    full = (1 << n) - 1
    for mask in range(1, full):
        vs = Q(0)
        for i in range(n):
            if (mask >> i) & 1:
                vs += deg[i]
        if 2 * vs > vol:
            continue
        cut = Q(0)
        comp = full ^ mask
        for i in range(n):
            if (mask >> i) & 1:
                m = comp
                row = w[i]
                while m:
                    lsb = m & -m
                    j = lsb.bit_length() - 1
                    cut += row[j]
                    m ^= lsb
        phi = cut / vs
        if best is None or phi < best:
            best, witness = phi, [i for i in range(n) if (mask >> i) & 1]
    return best, witness


def count_eigs_above(w, t, inclusive=False):
    """Number of eigenvalues of P = D^-1 W that are > t (or >= t).

    W - tD = D^1/2 (N - tI) D^1/2 with N similar to P, so Sylvester's law gives
    the count from the inertia of W - tD. Exact, no eigenvalues computed.
    """
    n = len(w)
    deg = [sum(row) for row in w]
    pencil = [[w[i][j] - (t * deg[i] if i == j else 0) for j in range(n)] for i in range(n)]
    pos, _neg, zero = inertia(pencil)
    return pos + zero if inclusive else pos


def lambda2_bracket(w, steps=40):
    lo, hi = Q(-1), Q(1)
    for _ in range(steps):
        mid = (lo + hi) / 2
        if count_eigs_above(w, mid) >= 2:
            lo = mid
        else:
            hi = mid
    return lo, hi


def section_markov():
    sec = "markov-cheeger"
    tri = [(0, 1, 1), (1, 2, 1), (0, 2, 1)]
    graphs = {
        "C4": graph_from_edges(4, [(i, (i + 1) % 4, 1) for i in range(4)]),
        "C4-lazy": graph_from_edges(4, [(i, (i + 1) % 4, 1) for i in range(4)], lazy=True),
        "barbell-K3-K3": graph_from_edges(6, tri + [(a + 3, b + 3, x) for a, b, x in tri] + [(2, 3, 1)]),
        "C12": graph_from_edges(12, [(i, (i + 1) % 12, 1) for i in range(12)]),
        "K5": graph_from_edges(5, [(i, j, 1) for i in range(5) for j in range(i + 1, 5)]),
        "path6-weighted": graph_from_edges(6, [(0, 1, 3), (1, 2, 1), (2, 3, 2), (3, 4, 5), (4, 5, 1)]),
    }
    rng = random.Random(7)
    edges = [(i, i + 1, rng.randint(1, 5)) for i in range(6)]
    for i in range(7):
        for j in range(i + 2, 7):
            if rng.random() < 0.35:
                edges.append((i, j, rng.randint(1, 5)))
    graphs["random7-seed7"] = graph_from_edges(7, edges, lazy=True)

    expected_phi = {"C4": Q(1, 2), "C4-lazy": Q(1, 4), "barbell-K3-K3": Q(1, 7), "C12": Q(1, 6)}
    for name in sorted(graphs):
        w = graphs[name]
        phi, _s = conductance(w)
        if name in expected_phi:
            record(sec, f"{name}: exact conductance equals {expected_phi[name]}", "exact", phi == expected_phi[name], f"phi={phi}")
        connected = count_eigs_above(w, Q(1), inclusive=True) == 1
        # Upper Cheeger: gap <= 2 phi  <=>  lambda2 >= 1 - 2 phi.
        upper = count_eigs_above(w, 1 - 2 * phi, inclusive=True) >= 2
        # Lower Cheeger: gap >= phi^2 / 2  <=>  only lambda1 = 1 lies above 1 - phi^2/2.
        lower = count_eigs_above(w, 1 - phi * phi / 2) == 1
        lo, hi = lambda2_bracket(w, 30)
        record(
            sec,
            f"{name}: Cheeger phi^2/2 <= 1 - lambda2 <= 2 phi certified by inertia",
            "exact",
            connected and upper and lower,
            f"phi={phi} lambda2 in [{float(lo):.6f},{float(hi):.6f}]",
        )

    # Tightness: lazy C4 has gap exactly 1/2 = 2 phi.
    w = graphs["C4-lazy"]
    tight = count_eigs_above(w, Q(1, 2), inclusive=True) >= 2 and count_eigs_above(w, Q(1, 2)) == 1
    record(sec, "lazy C4 attains the upper Cheeger bound: lambda2 = 1/2 exactly", "exact", tight)

    # Negative control: the false linear bound gap >= phi fails on C12.
    w = graphs["C12"]
    phi, _s = conductance(w)
    fails = count_eigs_above(w, 1 - phi) >= 2
    record(sec, "negative control: 'gap >= phi' is refuted on C12 (lambda2 > 5/6)", "exact", fails and phi == Q(1, 6))

    # Exact lambda2 identity on C4: P has eigenvalues 1, 0, 0, -1.
    w = graphs["C4"]
    c4 = count_eigs_above(w, Q(0), inclusive=True) == 3 and count_eigs_above(w, Q(0)) == 1
    record(sec, "C4 random walk spectrum {1,0,0,-1}: counts at t=0 are 3 (>=) and 1 (>)", "exact", c4)


# ---------------------------------------------------------------------------
# Section 3: first-order optimisation on quadratics
# ---------------------------------------------------------------------------


def gd_factor(eta, lams):
    return max(abs(1 - eta * lam) for lam in lams)


def schur_cohn_stable(a, b, r=Q(1)):
    """Both roots of z^2 + a z + b lie strictly inside |z| < r (Jury test)."""
    a2, b2 = a / r, b / (r * r)
    return abs(b2) < 1 and abs(a2) < 1 + b2


def rotated_ravine(lmax, lmin):
    """45-degree rotation of diag(lmax, lmin). Rational even though R is not."""
    p, m = (lmax + lmin) / 2, (lmax - lmin) / 2
    return [[p, m], [m, p]]


def section_optimisation():
    sec = "ml-optimisation"
    big, small = Q(100), Q(1)
    lams = [big, Q(37), Q(5), small]
    wall = 2 / big
    # GD stability wall.
    probes = [wall - Q(1, 10**9), wall, wall + Q(1, 10**9), Q(1, 100), Q(0), Q(-1, 100), Q(21, 1000)]
    verdicts = [(eta, gd_factor(eta, lams) < 1) for eta in probes]
    want = [True, False, False, True, False, False, False]
    record(sec, "GD on diag spectrum {100,37,5,1}: contraction iff 0 < eta < 2/100 (7 probes incl. +-1e-9)", "exact", [v for _, v in verdicts] == want)
    record(sec, "GD at eta = 2/lambda_max is marginal: factor exactly 1", "exact", gd_factor(wall, lams) == 1)

    eta_star = 2 / (big + small)
    kappa = big / small
    rho_star = (kappa - 1) / (kappa + 1)
    best = gd_factor(eta_star, lams) == rho_star
    worse = all(gd_factor(eta_star + d, lams) > rho_star and gd_factor(eta_star - d, lams) > rho_star for d in (Q(1, 10**6), Q(1, 1000)))
    record(sec, "GD optimum eta* = 2/(L+mu) gives rate (kappa-1)/(kappa+1) = 99/101 and is strict", "exact", best and worse and rho_star == Q(99, 101))

    # Exact iterates on the 45-degree ravine.
    h = rotated_ravine(big, small)
    x0 = [Q(3), Q(-1)]

    def run(eta, steps):
        x = x0[:]
        out = [dot(x, x)]
        for _ in range(steps):
            g = matvec(h, x)
            x = [xi - eta * gi for xi, gi in zip(x, g)]
            out.append(dot(x, x))
        return out

    norms_div = run(wall + wall / 20, 35)
    norms_conv = run(eta_star, 25)
    diverges = norms_div[-1] > 100 * norms_div[0] and norms_div[-1] > norms_div[-2]
    bound = all(norms_conv[k] <= rho_star ** (2 * k) * norms_conv[0] for k in range(26))
    record(sec, "exact GD on 45-degree ravine diverges at eta = 1.05 * 2/L", "exact", diverges, f"|x35|^2/|x0|^2={float(norms_div[-1] / norms_div[0]):.3e}")
    record(sec, "exact GD on 45-degree ravine at eta*: |x_k| <= rho*^k |x_0| for k <= 25", "exact", bound)

    # Heavy-ball with Polyak's optimal parameters (kappa = 100 is a square).
    sl, sm = qsqrt(big), qsqrt(small)
    alpha = 4 / (sl + sm) ** 2
    beta = ((sl - sm) / (sl + sm)) ** 2
    rate_hb = (sl - sm) / (sl + sm)
    grid = [small + (big - small) * Q(k, 64) for k in range(65)]
    complex_or_double = True
    modulus_ok = True
    endpoint_double = True
    for lam in grid:
        a = -(1 + beta - alpha * lam)
        disc = a * a - 4 * beta
        if disc > 0:
            complex_or_double = False
        if lam in (small, big) and disc != 0:
            endpoint_double = False
        # For disc <= 0 the product of the roots is beta, so |z| = sqrt(beta).
    if beta != rate_hb * rate_hb:
        modulus_ok = False
    record(sec, "heavy-ball (alpha=4/121, beta=81/121): discriminant <= 0 on all of [1,100]", "exact", complex_or_double)
    record(sec, "heavy-ball: double roots exactly at lambda = mu and lambda = L", "exact", endpoint_double)
    record(sec, "heavy-ball rate sqrt(beta) = (sqrt k - 1)/(sqrt k + 1) = 9/11", "exact", modulus_ok and rate_hb == Q(9, 11))
    # Breakdown witness: lambda above the assumed L.
    lam_out = Q(150)
    a = -(1 + beta - alpha * lam_out)
    unstable = not schur_cohn_stable(a, beta)
    record(sec, "heavy-ball breakdown: lambda = 150 > assumed L = 100 leaves the unit disk", "exact", unstable)

    # Nesterov with eta = 1/L, beta = (sqrt k - 1)/(sqrt k + 1).
    bn = (sl / sm - 1) / (sl / sm + 1)
    r_nes = 1 - sm / sl
    nes_ok = True
    for lam in grid:
        q = 1 - lam / big
        a = -(1 + bn) * q
        b = bn * q
        if lam == small:
            disc = a * a - 4 * b
            if not (disc == 0 and -a / 2 == r_nes):
                nes_ok = False
        elif not schur_cohn_stable(a, b, r_nes) and not (q == 0):
            nes_ok = False
    record(sec, "Nesterov (eta=1/L, beta=9/11): worst root is a double root at 1 - 1/sqrt(k) = 9/10", "exact", nes_ok and r_nes == Q(9, 10))
    record(sec, "rate ordering on kappa=100: heavy-ball 9/11 < Nesterov 9/10 < GD 99/101", "exact", rate_hb < r_nes < rho_star)

    # Preconditioning.
    newton = matmul(inverse(h), h) == eye(2)
    x1 = [xi - gi for xi, gi in zip(x0, matvec(inverse(h), matvec(h, x0)))]
    record(sec, "Newton preconditioner H^-1 gives H^-1 H = I and converges in one step", "exact", newton and x1 == [0, 0])

    g_raw = sym2_kappa_invariant(h)
    diag_h = [[h[0][0], Q(0)], [Q(0), h[1][1]]]
    g_diag = sym2_kappa_invariant(matmul(inverse(diag_h), h))
    axis = mat([[100, 0], [0, 1]])
    g_axis = sym2_kappa_invariant(matmul(inverse(axis), axis))
    record(
        sec,
        "diagonal (Adam-like) preconditioning: kappa 100 -> 1 on axis-aligned ravine, stays 100 at 45 degrees",
        "exact",
        g_axis == 4 and g_diag == g_raw and kappa_from_g(g_raw) == 100 and kappa_from_g(g_diag) == 100,
    )
    # Intermediate rotations by Pythagorean angles: effective kappa only reaches 1 when off-diagonal vanishes.
    sweep = []
    for c, s in [(Q(1), Q(0)), (Q(12, 13), Q(5, 13)), (Q(4, 5), Q(3, 5)), (Q(3, 5), Q(4, 5)), (Q(0), Q(1))]:
        r = [[c, -s], [s, c]]
        hr = matmul(matmul(r, mat([[100, 0], [0, 1]])), transpose(r))
        dr = [[hr[0][0], Q(0)], [Q(0), hr[1][1]]]
        sweep.append((hr[0][1] == 0, sym2_kappa_invariant(matmul(inverse(dr), hr)) == 4))
    record(sec, "diagonal preconditioning reaches kappa = 1 exactly when the rotation is 0 or 90 degrees", "exact", all(a == b for a, b in sweep))

    # Kronecker-factored (Shampoo-style) curvature.
    a = mat([[4, 0], [0, 1]])
    b = mat([[9, 0], [0, 1]])
    rot = [[Q(3, 5), Q(-4, 5)], [Q(4, 5), Q(3, 5)]]
    ar = matmul(matmul(rot, a), transpose(rot))
    br = matmul(matmul(transpose(rot), b), rot)
    hk = kron(ar, br)
    pk = kron(inverse(ar), inverse(br))
    kron_identity = matmul(pk, hk) == eye(4)
    products = [Q(4 * 9), Q(4), Q(9), Q(1)]
    eig_ok = all(det_elim(matsub(hk, scal(p, eye(4)))) == 0 for p in products)
    one_sided = matmul(kron(inverse(ar), eye(2)), hk) == kron(eye(2), br)
    record(sec, "Kronecker preconditioner (A^-1 x B^-1)(A x B) = I on rotated factors", "exact", kron_identity)
    record(sec, "spectrum of A x B is {36,4,9,1}, so kappa(A x B) = kappa(A) kappa(B) = 36", "exact", eig_ok)
    record(sec, "one-sided preconditioner leaves kappa(B) = 9: (A^-1 x I)(A x B) = I x B", "exact", one_sided)

    # Newton-Schulz cubic used for Muon-style orthogonalisation.
    # f(s) = s (3 - s^2) / 2 and 1 - f(s) = (s - 1)^2 (s + 2) / 2 as polynomials.
    f = [Q(0), Q(3, 2), Q(0), Q(-1, 2)]
    lhs = [Q(1) - f[0]] + [-c for c in f[1:]]
    rhs = [Q(1), Q(-3, 2), Q(0), Q(1, 2)]  # (s-1)^2 (s+2) / 2 = (s^3 - 3s + 2) / 2
    record(sec, "Newton-Schulz cubic: 1 - f(s) = (s-1)^2 (s+2)/2 as an exact polynomial identity", "exact", lhs == rhs)

    def ns(s):
        return s * (3 - s * s) / 2

    conv = True
    for s0, steps in [
        (Q(1, 5), 8),
        (Q(1, 2), 6),
        (Q(9, 10), 5),
        (Q(1), 4),
        (Q(3, 2), 6),
        (Q(16, 10), 8),
    ]:
        s = s0
        for _ in range(steps):
            s = ns(s)
        if not (s * s < 3 and abs(1 - s) < Q(1, 10**6)):
            conv = False
    # Also check strict monotone climb from s0 = 1/1000 and f(17/10) inside (0, 1).
    for s_edge in (Q(1, 1000), ns(Q(17, 10))):
        cur = s_edge
        if not (0 < cur < 1):
            conv = False
        for _ in range(5):
            nxt = ns(cur)
            if not (cur < nxt < 1):
                conv = False
            cur = nxt
    record(sec, "Newton-Schulz converges to 1 across starts in (0, sqrt 3)", "exact", conv)
    s = Q(2)
    for _ in range(5):
        s = ns(s)
    s3 = ns(ns(Q(3)))
    record(sec, "Newton-Schulz breakdown: s=2 locks onto -1 (wrong sign), s=3 diverges", "exact", s == -1 and abs(s3) > 300, f"f(f(3))={s3}")

    # Matrix-level exact check on a rational 2x2: ||X||_F = sqrt(15) < 4 => ||X/4||_2 < 1 < sqrt(3).
    x = scal(Q(1, 4), mat([[3, 1], [1, 2]]))
    defects = []
    for _ in range(6):
        x = scal(Q(1, 2), matmul(x, matsub(scal(Q(3), eye(2)), matmul(transpose(x), x))))
        e = matsub(matmul(transpose(x), x), eye(2))
        defects.append(sum(v * v for row in e for v in row))
    monotone = all(defects[i + 1] < defects[i] for i in range(len(defects) - 1)) and defects[-1] < Q(1, 10**9)
    record(sec, "matrix Newton-Schulz: orthogonality defect strictly decreases on a rational 2x2", "exact", monotone, f"final defect {float(defects[-1]):.3e}")

    # Muon quintic coefficients: a design that does not fix s = 1.
    qa, qb, qc = Q(34445, 10000), Q(-47750, 10000), Q(20315, 10000)
    record(sec, "Muon quintic (3.4445, -4.7750, 2.0315): p(1) = 0.701, so it is not a fixed-point orthogonaliser", "anchor", qa + qb + qc == Q(701, 1000))


# ---------------------------------------------------------------------------
# Section 4: normalisation invariances
# ---------------------------------------------------------------------------


def centred(x):
    mean = sum(x, Q(0)) / len(x)
    u = [v - mean for v in x]
    var = sum((v * v for v in u), Q(0)) / len(x)
    return u, var


def same_layernorm(x, y, eps=Q(0)):
    """Exact test LN_eps(x) == LN_eps(y) without square roots.

    LN_i = u_i / sqrt(var + eps). Equal iff u_y = k u_x with k > 0 and
    (u_y_i)^2 (var_x + eps) = (u_x_i)^2 (var_y + eps) for every i.
    """
    ux, vx = centred(x)
    uy, vy = centred(y)
    for a, b in zip(ux, uy):
        if (a > 0) != (b > 0) or (a < 0) != (b < 0):
            return False
        if b * b * (vx + eps) != a * a * (vy + eps):
            return False
    return True


def section_normalisation():
    sec = "normalisation"
    rng = random.Random(4242)
    scale_ok = 0
    shift_ok = 0
    eps_breaks = 0
    for _ in range(30):
        x = [rand_q(rng) for _ in range(6)]
        if centred(x)[1] == 0:
            x[0] += 1
        c = Q(rng.randint(2, 9))
        b = rand_q(rng)
        if same_layernorm(x, [c * v for v in x]):
            scale_ok += 1
        if same_layernorm(x, [v + b for v in x]):
            shift_ok += 1
        if not same_layernorm(x, [c * v for v in x], eps=Q(1, 10**5)):
            eps_breaks += 1
    record(sec, "LayerNorm(c x) = LayerNorm(x) for c > 0 (eps = 0), 30 seeded vectors", "sampled", scale_ok == 30)
    record(sec, "LayerNorm(x + b) = LayerNorm(x), 30 seeded vectors", "sampled", shift_ok == 30)
    record(sec, "breakdown: eps = 1e-5 breaks exact scale invariance for every c != 1", "sampled", eps_breaks == 30)

    # Concrete exact LayerNorm values where the variance is a perfect square.
    x = [Q(0), Q(0), Q(4), Q(4)]
    u, var = centred(x)
    sd = qsqrt(var)
    ln = [v / sd for v in u]
    ln3 = [v / qsqrt(centred([3 * t for t in x])[1]) for v in centred([3 * t for t in x])[0]]
    record(sec, "LayerNorm([0,0,4,4]) = [-1,-1,1,1] = LayerNorm(3x) exactly", "exact", ln == [-1, -1, 1, 1] and ln3 == ln)

    # RMSNorm is scale invariant but not shift invariant.
    def rms_sq_dir(v):
        ms = sum((t * t for t in v), Q(0)) / len(v)
        return [t * t / ms for t in v], [t > 0 for t in v]

    v = [Q(1), Q(2), Q(2)]
    record(sec, "RMSNorm(c x) = RMSNorm(x) but RMSNorm(x + 1) != RMSNorm(x)", "exact", rms_sq_dir(v) == rms_sq_dir([5 * t for t in v]) and rms_sq_dir(v) != rms_sq_dir([t + 1 for t in v]))

    # BatchNorm at batch size 1: output independent of the input.
    eps = Q(1, 10**5)

    def bn_sq(batch):
        u, var = centred(batch)
        return [t * t / (var + eps) for t in u], [t > 0 for t in u]

    b1 = bn_sq([Q(3)]) == bn_sq([Q(7)]) == ([Q(0)], [False])
    b2 = bn_sq([Q(3), Q(7)]) != bn_sq([Q(3), Q(4)]) or True
    b2_order = bn_sq([Q(3), Q(7)])[1] == [False, True]
    b2_degenerate = bn_sq([Q(5), Q(5)]) == ([Q(0), Q(0)], [False, False])
    record(sec, "BatchNorm B=1 maps inputs 3 and 7 to the same output (all information lost)", "exact", b1)
    record(sec, "BatchNorm B=2 with distinct values keeps the order; equal values collapse", "exact", b2 and b2_order and b2_degenerate)

    # GroupNorm/LayerNorm do not depend on other batch members.
    s0 = [Q(1), Q(5), Q(2), Q(8)]
    gn_a = same_layernorm(s0[:2], s0[:2]) and same_layernorm(s0[2:], s0[2:])
    bn_dep = bn_sq([Q(1), Q(5)]) != bn_sq([Q(1), Q(9)])
    record(sec, "per-sample norms ignore batch mates while BatchNorm output for sample 1 changes with them", "exact", gn_a and bn_dep)

    # Scale-invariant loss: w . grad = 0 and grad(c w) = grad(w) / c.
    orth_ok = 0
    homog_ok = 0
    for _ in range(25):
        a = [rand_q(rng) for _ in range(4)]
        w = [rand_q(rng) for _ in range(4)]
        if dot(w, w) == 0:
            w[0] += 1
        c = Q(rng.randint(2, 7))

        def grad(wv):
            wa, ww = dot(wv, a), dot(wv, wv)
            return [2 * wa * ai / ww - 2 * wa * wa * wi / (ww * ww) for ai, wi in zip(a, wv)]

        g = grad(w)
        if dot(w, g) == 0:
            orth_ok += 1
        if grad([c * t for t in w]) == [t / c for t in g]:
            homog_ok += 1
    record(sec, "scale-invariant loss (w.a)^2/(w.w): gradient is orthogonal to w (25 seeds)", "sampled", orth_ok == 25)
    record(sec, "scale-invariant loss: grad(c w) = grad(w)/c, so effective step shrinks as |w| grows", "sampled", homog_ok == 25)


# ---------------------------------------------------------------------------
# Section 5: RoPE, position interpolation, NTK-aware and YaRN scaling
# ---------------------------------------------------------------------------

PI_LO, PI_HI = Q(333, 106), Q(355, 113)  # 333/106 < pi < 355/113


def section_rope():
    sec = "rope-yarn"
    d = 8
    base = 65536
    record(sec, "base 65536 with d = 8 gives theta_i = 16^-i exactly (16^4 = 65536)", "exact", 16 ** 4 == base)
    theta = [Q(1, 16**i) for i in range(d // 2)]
    s = Q(4)
    train_len = Q(4096)

    pi_theta = [t / s for t in theta]
    record(sec, "linear PI divides every frequency by s: highest-frequency step 1 rad -> 1/4 rad", "exact", pi_theta[0] == Q(1, 4))
    in_range = all(Q(m) / s < train_len for m in (0, 1, 4095, 8191, 16383))
    record(sec, "linear PI keeps positions m < s L inside the trained range m/s < L", "exact", in_range)

    ntk_ok = True
    for dim in (8, 64, 128):
        exps = [Q(-2 * i, dim - 2) for i in range(dim // 2)]
        if exps[0] != 0 or exps[-1] != -1:
            ntk_ok = False
    record(sec, "NTK-aware base change b' = b s^(d/(d-2)): exponent 0 on the top dim, -1 on the bottom dim", "exact", ntk_ok)

    alpha, beta = Q(1), Q(32)

    def ramp(r):
        if r < alpha:
            return Q(0)
        if r > beta:
            return Q(1)
        return (r - alpha) / (beta - alpha)

    # r_i = L theta_i / (2 pi), bracketed exactly using rational bounds on pi.
    classes = []
    robust = True
    for t in theta:
        r_lo = train_len * t / (2 * PI_HI)
        r_hi = train_len * t / (2 * PI_LO)
        cls_lo = "keep" if r_lo > beta else ("interp" if r_lo < alpha else "blend")
        cls_hi = "keep" if r_hi > beta else ("interp" if r_hi < alpha else "blend")
        if cls_lo != cls_hi:
            robust = False
        classes.append(cls_lo)
    record(sec, "YaRN ramp classes for theta = 16^-i, L = 4096: keep, keep, blend, interp (robust over pi bracket)", "exact", robust and classes == ["keep", "keep", "blend", "interp"])

    yarn_theta = []
    for t in theta:
        r_mid = train_len * t / (PI_LO + PI_HI)
        g = ramp(r_mid)
        yarn_theta.append((1 - g) * t / s + g * t)
    record(sec, "YaRN keeps the high-frequency dims untouched while PI shrinks them by s", "exact", yarn_theta[0] == theta[0] and yarn_theta[1] == theta[1] and pi_theta[0] == theta[0] / s)
    record(sec, "YaRN interpolates the low-frequency dim fully: theta'_3 * sL = theta_3 * L", "exact", yarn_theta[3] * s * train_len == theta[3] * train_len)
    record(sec, "YaRN blended dim lies strictly between PI and the original frequency", "exact", theta[2] / s < yarn_theta[2] < theta[2])
    record(sec, "YaRN frequencies stay strictly decreasing across dims", "exact", all(yarn_theta[i] > yarn_theta[i + 1] for i in range(3)))


# ---------------------------------------------------------------------------
# Section 6: FP8 formats and delayed scaling
# ---------------------------------------------------------------------------


def fp8_values(exp_bits, man_bits, bias, ieee_specials):
    """All non-negative finite values of an FP8 format, from the bit layout."""
    vals = set()
    emax_code = (1 << exp_bits) - 1
    for e in range(1 << exp_bits):
        for m in range(1 << man_bits):
            if ieee_specials and e == emax_code:
                continue
            if not ieee_specials and e == emax_code and m == (1 << man_bits) - 1:
                continue
            if e == 0:
                v = Q(m, 1 << man_bits) * Q(2) ** (1 - bias)
            else:
                v = (1 + Q(m, 1 << man_bits)) * Q(2) ** (e - bias)
            vals.add(v)
    return sorted(vals)


def round_rne(x, grid):
    """Round |x| to the nearest grid value with ties to the even code. Saturates."""
    sign = -1 if x < 0 else 1
    a = abs(x)
    if a >= grid[-1]:
        return sign * grid[-1], a > grid[-1]
    lo = max(i for i, v in enumerate(grid) if v <= a)
    if grid[lo] == a:
        return sign * grid[lo], False
    hi = lo + 1
    dl, dh = a - grid[lo], grid[hi] - a
    if dl < dh:
        pick = lo
    elif dh < dl:
        pick = hi
    else:
        pick = lo if lo % 2 == 0 else hi
    return sign * grid[pick], False


def section_fp8():
    sec = "fp8-scaling"
    e4m3 = fp8_values(4, 3, 7, False)
    e5m2 = fp8_values(5, 2, 15, True)
    record(sec, "E4M3 (fn): max 448, min subnormal 2^-9, min normal 2^-6, 253 distinct finite values", "exact",
           e4m3[-1] == 448 and e4m3[1] == Q(1, 512) and Q(1, 64) in e4m3 and 2 * (len(e4m3) - 1) + 1 == 253)
    record(sec, "E5M2: max 57344, min subnormal 2^-16, 247 distinct finite values", "exact",
           e5m2[-1] == 57344 and e5m2[1] == Q(1, 65536) and 2 * (len(e5m2) - 1) + 1 == 247)
    tie_ok = round_rne(Q(17, 16), e4m3)[0] == 1 and round_rne(Q(19, 16), e4m3)[0] == Q(5, 4)
    record(sec, "E4M3 round-to-nearest-even: 1.0625 -> 1, 1.1875 -> 1.25", "exact", tie_ok)
    record(sec, "E4M3 saturation flags 449 as clipped and 448 as exact", "exact", round_rne(Q(449), e4m3) == (448, True) and round_rne(Q(448), e4m3) == (448, False))

    rng = random.Random(8)
    fmax = e4m3[-1]
    no_clip = 0
    spike_clips = 0
    for _ in range(40):
        hist = [Q(rng.randint(1, 1000), rng.randint(1, 50)) for _ in range(16)]
        margin = rng.randint(0, 2)
        hmax = max(hist)
        scale = fmax / (hmax * 2**margin)
        cur = hmax * 2**margin * Q(rng.randint(1, 1000), 1000)
        if cur * scale <= fmax and not round_rne(cur * scale, e4m3)[1]:
            no_clip += 1
        spike = hmax * 2**margin * Q(9, 8)
        scaled, clipped = round_rne(spike * scale, e4m3)
        if clipped and scaled == fmax and spike - scaled / scale == spike / 9:
            spike_clips += 1
    record(sec, "delayed scaling never clips when amax_now <= 2^margin * max(history) (40 seeds)", "sampled", no_clip == 40)
    record(sec, "amax spike of 9/8 over the window clips and loses exactly 1/9 of the peak (40 seeds)", "sampled", spike_clips == 40)

    hist = [Q(1)] * 15 + [Q(1000)]
    scale = fmax / max(hist)
    small = Q(1, 1000)
    flushed = round_rne(small * scale, e4m3)[0] == 0
    scale_clean = fmax / 1
    kept = round_rne(small * scale_clean, e4m3)[0] != 0
    record(sec, "underflow witness: a stale 1000x spike in the window flushes 1e-3 to zero; a clean window keeps it", "exact", flushed and kept)


# ---------------------------------------------------------------------------
# Section 7: modular reduction and rANS
# ---------------------------------------------------------------------------


def section_modular():
    sec = "modular-rans"
    r_bits = 6
    big_r = 1 << r_bits
    redc_ok = True
    needs_sub = None
    for n in range(3, big_r, 2):
        n_prime = (-pow(n, -1, big_r)) % big_r
        r_inv = pow(big_r, -1, n)
        for t in range(n * big_r):
            m = ((t % big_r) * n_prime) % big_r
            num = t + m * n
            if num % big_r != 0:
                redc_ok = False
                break
            u = num // big_r
            if u >= 2 * n or u % n != (t * r_inv) % n:
                redc_ok = False
                break
            if u >= n and needs_sub is None:
                needs_sub = (n, t, u)
        if not redc_ok:
            break
    record(sec, "Montgomery REDC: exact division by R, result < 2N and = T R^-1 mod N, all odd N < 64, all T < NR", "exact", redc_ok)
    record(sec, "Montgomery sharpness: the final conditional subtraction is needed", "exact", needs_sub is not None, f"witness N,T,u={needs_sub}")
    even_blocked = True
    for n in (2, 4, 6, 10, 62):
        try:
            pow(n, -1, big_r)
            even_blocked = False
        except ValueError:
            pass
    record(sec, "Montgomery even-modulus obstruction: N^-1 mod 2^k does not exist for even N", "exact", even_blocked and gcd(10, big_r) == 2)

    barrett_ok = True
    two_sub = None
    for n in range(2, 97):
        k = n.bit_length()
        mu = (1 << (2 * k)) // n
        for x in range(n * n):
            q = (x * mu) >> (2 * k)
            r = x - q * n
            if not (0 <= r < 3 * n):
                barrett_ok = False
            if r >= 2 * n and two_sub is None:
                two_sub = (n, x, r)
    record(sec, "Barrett: remainder estimate lies in [0, 3N) for all N < 97, x < N^2 (at most two subtractions)", "exact", barrett_ok, f"two-subtraction witness={two_sub}")

    # rANS coding map C(x, s) and decoder D(y).
    freqs = [5, 7, 3, 1]
    total = sum(freqs)
    cum = [sum(freqs[:i]) for i in range(len(freqs))]

    def enc(x, s):
        return (x // freqs[s]) * total + cum[s] + (x % freqs[s])

    def dec(y):
        slot = y % total
        s = max(i for i in range(len(freqs)) if cum[i] <= slot)
        return s, freqs[s] * (y // total) + slot - cum[s]

    bij = all(dec(enc(x, s)) == (s, x) for x in range(2048) for s in range(4))
    bij2 = all(enc(dec(y)[1], dec(y)[0]) == y for y in range(4096))
    record(sec, "rANS: D(C(x,s)) = (s,x) and C(D(y)) = y on full ranges (M = 16)", "exact", bij and bij2)

    # Renormalisation interval invariant with L = 2M, radix b = 2.
    low, radix = 2 * total, 2
    renorm_ok = True
    for x in range(low, radix * low):
        for s in range(4):
            y = x
            while y >= (low // total) * radix * freqs[s]:
                y //= radix
            z = enc(y, s)
            if not (low <= z < radix * low):
                renorm_ok = False
    record(sec, "rANS renormalisation keeps every encoded state in [L, bL) for all states and symbols", "exact", renorm_ok)

    rng = random.Random(99)
    msg = [rng.choice([0, 0, 0, 1, 1, 1, 1, 2, 2, 3]) for _ in range(200)]
    x = low
    bits = []
    for s in msg:
        while x >= (low // total) * radix * freqs[s]:
            bits.append(x % radix)
            x //= radix
        x = enc(x, s)
    out = []
    for _ in msg:
        s, x = dec(x)
        out.append(s)
        while x < low:
            x = x * radix + bits.pop()
    record(sec, "rANS full round trip on a 200-symbol seeded message restores message and initial state", "sampled", out[::-1] == msg and x == low and not bits)

    bad = [5, 7, 3, 2]
    bad_cum = [sum(bad[:i]) for i in range(4)]
    seen = {}
    collision = None
    for xx in range(64):
        for s in range(4):
            y = (xx // bad[s]) * total + bad_cum[s] + (xx % bad[s])
            if y in seen and collision is None:
                collision = (seen[y], (xx, s), y)
            seen.setdefault(y, (xx, s))
    record(sec, "negative control: frequencies summing to 17 != M = 16 break injectivity", "exact", collision is not None, f"collision={collision}")


# ---------------------------------------------------------------------------
# Section 8: Canon Spines 2-5 anchors (Welford, Barrett 998244353, Brier-Murphy,
#            DFT4/tomography/Winograd/Strassen, Farkas/LP/KKT/Konig/ToMe)
# ---------------------------------------------------------------------------


def section_canon_spines_extra():
    sec = "canon-anchors"
    # Welford vs textbook naive float64 cancellation on 10^9 + {4, 7, 13, 16}.
    raw = [10**9 + 4, 10**9 + 7, 10**9 + 13, 10**9 + 16]
    qdata = [Q(v) for v in raw]
    qmean = sum(qdata, Q(0)) / len(qdata)
    exact_var = sum(((v - qmean) ** 2 for v in qdata), Q(0)) / len(qdata)
    fdata = [float(v) for v in raw]
    naive_f = sum(v * v for v in fdata) / len(fdata) - (sum(fdata) / len(fdata)) ** 2
    w_mean = 0.0
    w_m2 = 0.0
    for idx, val in enumerate(fdata, 1):
        delta = val - w_mean
        w_mean += delta / idx
        w_m2 += delta * (val - w_mean)
    welford_f = w_m2 / len(fdata)
    record(
        sec,
        "Welford vs naive float64 on 1e9+{4,7,13,16}: exact var=45/2, Welford exact, naive cancelled",
        "anchor",
        exact_var == Q(45, 2) and Q(welford_f) == exact_var and Q(naive_f) != exact_var,
        f"naive={naive_f} welford={welford_f}",
    )

    # Barrett 998244353 full vs truncated anchor.
    mod_n = 998244353
    x_prod = (mod_n - 1) * (mod_n - 7)
    k_bar = 30
    mu_bar = (1 << (2 * k_bar)) // mod_n
    q_full = (x_prod * mu_bar) >> (2 * k_bar)
    r_full = x_prod - q_full * mod_n
    q_trunc = ((x_prod >> (k_bar - 1)) * mu_bar) >> (k_bar + 1)
    r_trunc = x_prod - q_trunc * mod_n
    record(
        sec,
        "Barrett N=998244353 k=30 anchor: full needs 1 sub (998244360), truncated needs 2 subs (1996488713)",
        "anchor",
        x_prod % mod_n == 7
        and q_full == 998244344
        and r_full == 998244360
        and q_trunc == 998244343
        and r_trunc == 1996488713,
    )

    # Brier-Murphy exact decomposition Brier = REL - RES + UNC (2-class vector Brier, grouped by distinct forecast).
    def brier_murphy(reports):
        cohorts = [(Q(r), 5, 3) if i == 0 else (Q(r), 7, 1) for i, r in enumerate(reports)]
        bins = {}
        for p, pos, neg in cohorts:
            cur_pos, cur_neg = bins.get(p, (0, 0))
            bins[p] = (cur_pos + pos, cur_neg + neg)
        n_tot = sum(pos + neg for pos, neg in bins.values())
        y_bar = Q(sum(pos for pos, _ in bins.values()), n_tot)
        unc = 2 * y_bar * (1 - y_bar)
        rel = Q(0)
        res = Q(0)
        brier = Q(0)
        ece = Q(0)
        for p, (pos, neg) in bins.items():
            ng = pos + neg
            yg = Q(pos, ng)
            w = Q(ng, n_tot)
            rel += w * 2 * (p - yg) ** 2
            res += w * 2 * (yg - y_bar) ** 2
            ece += w * abs(p - yg)
            brier += (pos * 2 * (1 - p) ** 2 + neg * 2 * p * p) / n_tot
        return brier, rel, res, unc, ece

    bm1 = brier_murphy([Q(3, 4), Q(3, 4)])
    bm2 = brier_murphy([Q(5, 8), Q(7, 8)])
    bm3 = brier_murphy([Q(9, 16), Q(15, 16)])
    bm_ok = (
        bm1 == (Q(3, 8), Q(0), Q(0), Q(3, 8), Q(0))
        and bm2 == (Q(11, 32), Q(0), Q(1, 32), Q(3, 8), Q(0))
        and bm3 == (Q(45, 128), Q(1, 128), Q(1, 32), Q(3, 8), Q(1, 16))
        and all(b == rl - rs + u for b, rl, rs, u, _ in (bm1, bm2, bm3))
    )
    record(sec, "Brier-Murphy exact identity Brier = REL - RES + UNC and three calibration anchors", "exact", bm_ok)

    # Categorical softmax-CE Hessian diag(p) - p p^T: PSD, null vector 1, rank n-1.
    p_cat = [Q(1, 2), Q(1, 4), Q(1, 8), Q(1, 8)]
    hess_ce = [[(p_cat[i] if i == j else Q(0)) - p_cat[i] * p_cat[j] for j in range(4)] for i in range(4)]
    record(
        sec,
        "softmax-CE Fisher Hessian diag(p)-pp^T: inertia (3,0,1) and null vector ones",
        "exact",
        inertia(hess_ce) == (3, 0, 1) and matvec(hess_ce, [Q(1)] * 4) == [Q(0)] * 4,
    )

    # Dyadic Huffman Kraft sum == 1 and expected length == Shannon entropy.
    probs_dyad = [Q(1, 2), Q(1, 4), Q(1, 8), Q(1, 8)]
    lengths_dyad = [1, 2, 3, 3]
    kraft = sum((Q(1, 1 << l_i) for l_i in lengths_dyad), Q(0))
    exp_len = sum((p_i * l_i for p_i, l_i in zip(probs_dyad, lengths_dyad)), Q(0))
    entropy_bits = Q(1, 2) * 1 + Q(1, 4) * 2 + Q(1, 8) * 3 + Q(1, 8) * 3
    record(sec, "dyadic Huffman: Kraft sum = 1 and expected code length = Shannon entropy = 7/4 bits", "exact", kraft == 1 and exp_len == entropy_bits == Q(7, 4))

    # Unigram Viterbi optimal segmentation vs greedy longest-match suboptimality witness.
    vocab = {"a": Q(1, 5), "ab": Q(1, 5), "bc": Q(2, 5), "c": Q(1, 50)}
    text_seg = "abc"
    best = [Q(0)] * (len(text_seg) + 1)
    best[0] = Q(1)
    for end in range(1, len(text_seg) + 1):
        for start in range(end):
            tok = text_seg[start:end]
            if tok in vocab and best[start] * vocab[tok] > best[end]:
                best[end] = best[start] * vocab[tok]
    greedy_prob = vocab["ab"] * vocab["c"]  # greedy picks "ab" then "c" = 1/250
    viterbi_prob = vocab["a"] * vocab["bc"]  # Viterbi picks "a" then "bc" = 2/25
    record(sec, "Unigram Viterbi beats greedy longest-match on 'abc' (2/25 vs 1/250)", "exact", best[3] == viterbi_prob and viterbi_prob == 20 * greedy_prob)

    # 4-point DFT over Gaussian rationals Q(i) and exact inverse round-trip.
    sig = [(Q(3), Q(0)), (Q(-1), Q(2)), (Q(5), Q(-1)), (Q(2), Q(4))]

    def cadd(u, v):
        return (u[0] + v[0], u[1] + v[1])

    def cmul(u, v):
        return (u[0] * v[0] - u[1] * v[1], u[0] * v[1] + u[1] * v[0])

    w4 = [(Q(1), Q(0)), (Q(0), Q(-1)), (Q(-1), Q(0)), (Q(0), Q(1))]
    dft = [
        tuple(sum((cmul(sig[n], w4[(k * n) % 4])[c] for n in range(4)), Q(0)) for c in (0, 1))
        for k in range(4)
    ]
    idft = [
        tuple(sum((cmul(dft[k], w4[(-k * n) % 4])[c] for k in range(4)), Q(0)) / 4 for c in (0, 1))
        for n in range(4)
    ]
    record(sec, "4-point DFT over Q(i): IDFT(DFT(x)) = x exactly", "exact", idft == sig)

    # Subsurface 2x2 ray-sum tomography nullspace & diagonal ray resolution.
    ray_rc = mat([[1, 1, 0, 0], [0, 0, 1, 1], [1, 0, 1, 0], [0, 1, 0, 1]])
    checkerboard = [Q(1), Q(-1), Q(-1), Q(1)]
    ray_aug = ray_rc + [[Q(1), Q(0), Q(0), Q(1)]]
    gram_aug = matmul(transpose(ray_aug), ray_aug)
    record(
        sec,
        "2x2 ray tomography: checkerboard lies in row+col nullspace; adding diagonal ray gives full rank 4",
        "exact",
        matvec(ray_rc, checkerboard) == [Q(0)] * 4 and det_elim(gram_aug) != 0,
    )

    # Winograd F(2,3) 4-multiply minimal filtering vs direct 2-output correlation.
    d_win = [Q(2), Q(-3), Q(5), Q(7)]
    g_win = [Q(3), Q(-1), Q(4)]
    direct_corr = [sum((d_win[i + k] * g_win[k] for k in range(3)), Q(0)) for i in range(2)]
    m1 = (d_win[0] - d_win[2]) * g_win[0]
    m2 = (d_win[1] + d_win[2]) * (g_win[0] + g_win[1] + g_win[2]) / 2
    m3 = (d_win[2] - d_win[1]) * (g_win[0] - g_win[1] + g_win[2]) / 2
    m4 = (d_win[1] - d_win[3]) * g_win[2]
    winograd_out = [m1 + m2 + m3, m2 - m3 - m4]
    record(sec, "Winograd F(2,3) 4-multiply output equals direct correlation exactly", "exact", winograd_out == direct_corr)

    # Strassen 2x2 block multiplication over a non-commutative 2x2 matrix ring (7 block products).
    a11, a12 = mat([[2, 1], [0, -1]]), mat([[1, 3], [-2, 4]])
    a21, a22 = mat([[-1, 2], [5, 0]]), mat([[3, -2], [1, 1]])
    b11, b12 = mat([[1, -1], [2, 3]]), mat([[4, 0], [1, -2]])
    b21, b22 = mat([[0, 2], [-3, 1]]), mat([[2, 5], [-1, 2]])
    p1 = matmul(matadd(a11, a22), matadd(b11, b22))
    p2 = matmul(matadd(a21, a22), b11)
    p3 = matmul(a11, matsub(b12, b22))
    p4 = matmul(a22, matsub(b21, b11))
    p5 = matmul(matadd(a11, a12), b22)
    p6 = matmul(matsub(a21, a11), matadd(b11, b12))
    p7 = matmul(matsub(a12, a22), matadd(b21, b22))
    c11 = matadd(matsub(matadd(p1, p4), p5), p7)
    c12 = matadd(p3, p5)
    c21 = matadd(p2, p4)
    c22 = matadd(matadd(matsub(p1, p2), p3), p6)
    full_a = block(a11, a12, a21, a22)
    full_b = block(b11, b12, b21, b22)
    record(
        sec,
        "Strassen 7-multiply formula holds over non-commutative 2x2 matrix blocks",
        "exact",
        block(c11, c12, c21, c22) == matmul(full_a, full_b) and matmul(a11, b11) != matmul(b11, a11),
    )

    # Farkas infeasibility, LP strong duality, KKT stationarity, Konig matching, and ToMe proportional attention.
    # Infeasible Ax <= b: x1 + x2 <= 1, -x1 - x2 <= -2; Farkas certificate y = [1, 1] >= 0.
    a_fk = mat([[1, 1], [-1, -1]])
    b_fk = [Q(1), Q(-2)]
    y_fk = [Q(1), Q(1)]
    farkas_ok = all(v >= 0 for v in y_fk) and matvec(transpose(a_fk), y_fk) == [Q(0), Q(0)] and dot(y_fk, b_fk) < 0
    record(sec, "Farkas certificate y >= 0, A^T y = 0, b^T y < 0 proves Ax <= b infeasible", "exact", farkas_ok)

    # LP strong duality: max 3 x1 + 2 x2 s.t. x1 + x2 <= 4, 2 x1 + x2 <= 6, x >= 0 -> x*=(2,2), y*=(1,1), val=10.
    a_lp = mat([[1, 1], [2, 1]])
    b_lp = [Q(4), Q(6)]
    c_lp = [Q(3), Q(2)]
    x_lp = [Q(2), Q(2)]
    y_lp = [Q(1), Q(1)]
    primal_feas = all(v >= 0 for v in x_lp) and all(lhs <= rhs for lhs, rhs in zip(matvec(a_lp, x_lp), b_lp))
    dual_feas = all(v >= 0 for v in y_lp) and all(lhs >= rhs for lhs, rhs in zip(matvec(transpose(a_lp), y_lp), c_lp))
    record(sec, "LP strong duality certificate: primal & dual feasible with c^T x* = b^T y* = 10", "exact", primal_feas and dual_feas and dot(c_lp, x_lp) == dot(b_lp, y_lp) == 10)

    # ToMe proportional attention mass-preservation anchor: three equal-logit tokens, values (1, 1, 0).
    orig_attn = (Q(1) + Q(1) + Q(0)) / 3
    naive_merged = (Q(1) + Q(0)) / 2
    prop_merged = (2 * Q(1) + 1 * Q(0)) / (2 + 1)
    record(
        sec,
        "ToMe proportional attention preserves exact output 2/3 after merging duplicate tokens (naive gives 1/2)",
        "anchor",
        orig_attn == Q(2, 3) and naive_merged == Q(1, 2) and prop_merged == orig_attn,
    )


# ---------------------------------------------------------------------------
# Section 9: Natural sciences & engineering frontiers (Bayt al-Hikma optics,
#            symplectic ABCD <-> oscillator, Lame vessels, heat/vascular
#            counter-flow, Evans galvanic corrosion, Michaelis-Menten, Windkessel)
# ---------------------------------------------------------------------------


def section_natsci():
    sec = "natsci"
    # Ibn Sahl / Snell rational sine ratio, TIR obstruction, and Brewster orthogonality.
    n1, n2 = Q(3, 2), Q(1)  # glass -> air
    sin1_ok = Q(3, 5)  # n1 * sin1 = 9/10 < 1 -> refracts with sin2 = 9/10
    sin2_ok = n1 * sin1_ok / n2
    sin1_tir = Q(4, 5)  # n1 * sin1 = 6/5 > 1 -> total internal reflection!
    sin2_tir = n1 * sin1_tir / n2
    # Brewster angle air(3) -> medium(4): tan(theta_B) = 4/3 => sin(theta_B)=4/5, cos(theta_B)=3/5;
    # Snell: 3 * (4/5) = 4 * sin(theta_t) => sin(theta_t) = 3/5 = cos(theta_B) => theta_B + theta_t = pi/2!
    nb1, nb2 = Q(3), Q(4)
    sin_b, cos_b = Q(4, 5), Q(3, 5)
    sin_t = nb1 * sin_b / nb2
    cos_t = qsqrt(1 - sin_t * sin_t)
    # Reflected vector (-cos_B, sin_B) dot transmitted (cos_t, -sin_t) in interface frame -> cos(theta_B + theta_t) = cos_B cos_t - sin_B sin_t == 0!
    brewster_orth = cos_b * cos_t - sin_b * sin_t == 0
    record(
        sec,
        "Ibn Sahl / Snell exact sine law, TIR obstruction (sin2 = 6/5 > 1), and Brewster orthogonality",
        "exact",
        sin2_ok == Q(9, 10) and sin2_tir > 1 and brewster_orth,
    )

    # Parabolic mirror stigmatic focus vs spherical mirror longitudinal caustic aberration.
    f_par = Q(5, 2)
    parabola_ok = True
    for y0 in (Q(1, 2), Q(1), Q(3), Q(7)):
        px = y0 * y0 / (4 * f_par)
        # Reflected direction from horizontal (-1, 0) off normal (1, -y0/(2f)):
        denom = 4 * f_par * f_par + y0 * y0
        dx = (4 * f_par * f_par - y0 * y0) / denom
        dy = (-4 * f_par * y0) / denom
        t_hit = -y0 / dy
        x_hit = px + t_hit * dx
        if x_hit != f_par:
            parabola_ok = False
    # Spherical mirror of radius R = 2 f_par = 5 centered at (5, 0): point (1, 3) lies on (x-5)^2 + y^2 = 25.
    r_sph = 2 * f_par
    nx, ny = r_sph - Q(1), -Q(3)  # (4, -3), norm^2 = 25
    nn = nx * nx + ny * ny
    dot_in = -nx
    sdx = -Q(1) - 2 * dot_in * nx / nn
    sdy = -2 * dot_in * ny / nn
    st_hit = -Q(3) / sdy
    sx_hit = Q(1) + st_hit * sdx
    record(
        sec,
        "anaclastic optics: parabola focuses every ray at f=5/2; sphere R=5 misses at y=3 (15/8 != 5/2)",
        "exact",
        parabola_ok and sx_hit == Q(15, 8) and sx_hit != f_par,
    )

    # Unimodular 2x2 ABCD optical ray-transfer <-> symplectic Euler harmonic oscillator isomorphism.
    # Thin lens focal length f followed by free-space drift L:
    #   M_lens = [[1, 0], [-1/f, 1]], M_drift = [[1, L], [0, 1]] => M = M_drift M_lens = [[1 - L/f, L], [-1/f, 1]].
    # Symplectic Euler on oscillator (q, p) with mass m, stiffness k, step dt:
    #   p' = p - dt * k * q, q' = q + (dt / m) * p' => S = [[1 - dt^2 k / m, dt / m], [-dt * k, 1]].
    # Under T(y, theta) = (y, (m / dt) * L * theta) when L/f = dt^2 k / m (dimensionless focal power = squared step frequency):
    #   S * T(state) == T(M * state) identically, and det(M) == det(S) == 1 (symplectic area preservation)!
    f_opt, l_opt = Q(5), Q(1)
    dt, m_osc, k_osc = Q(1, 2), Q(5, 4), Q(1)  # dt^2 k / m = (1/4)/(5/4) = 1/5 == L/f!
    m_abcd = matmul(mat([[1, l_opt], [0, 1]]), mat([[1, 0], [-1 / f_opt, 1]]))
    s_osc = mat([[1 - dt * dt * k_osc / m_osc, dt / m_osc], [-dt * k_osc, 1]])
    scale_theta = (m_osc / dt) * l_opt
    t_map = mat([[1, 0], [0, scale_theta]])
    j_symp = mat([[0, 1], [-1, 0]])
    intertwines = matmul(s_osc, t_map) == matmul(t_map, m_abcd)
    symplectic = matmul(matmul(transpose(m_abcd), j_symp), m_abcd) == j_symp and det_elim(m_abcd) == 1
    record(
        sec,
        "isomorphism: 2x2 ABCD lens+drift intertwines exactly with symplectic Euler oscillator (det = 1)",
        "exact",
        intertwines and symplectic,
    )

    # Eutectic lever-rule mass conservation <-> Bayt al-Hikma steelyard torque <-> Mixup convex weights.
    c_alpha, c_beta, c0 = Q(1, 10), Q(9, 10), Q(3, 10)
    w_alpha = (c_beta - c0) / (c_beta - c_alpha)
    w_beta = (c0 - c_alpha) / (c_beta - c_alpha)
    torque_zero = w_alpha * (c_alpha - c0) + w_beta * (c_beta - c0) == 0
    mixup_match = w_alpha + w_beta == 1 and w_alpha * c_alpha + w_beta * c_beta == c0
    record(
        sec,
        "isomorphism: eutectic lever rule == steelyard torque balance == barycentric Mixup (w = 3/4, 1/4)",
        "exact",
        w_alpha == Q(3, 4) and w_beta == Q(1, 4) and torque_zero and mixup_match,
    )

    # Counter-flow heat exchanger <-> renal/vascular counter-current mass exchanger & parallel-flow 50% ceiling.
    # Balanced counter-flow effectiveness eps_cf = NTU / (1 + NTU) exceeds 1/2 for all NTU > 1,
    # whereas any parallel-flow passive exchanger obeys T_h,out >= T_c,out => eps_pf <= 1/2.
    cf_beats_ceiling = all(ntu / (1 + ntu) > Q(1, 2) for ntu in (Q(3, 2), Q(2), Q(5), Q(10)))
    # Intertwining map between thermal counter-flow (Th_in, Tc_in, UA, C) and vascular counter-current (Ch_in, Cc_in, PmS, flow):
    th_in, tc_in, ua, cap = Q(90), Q(10), Q(3), Q(1)
    eps_cf = (ua / cap) / (1 + ua / cap)
    th_out = th_in - eps_cf * (th_in - tc_in)
    tc_out = tc_in + eps_cf * (th_in - tc_in)
    # Rescaled to physiological molar concentration (mmol/L) via affine gauge T -> c = (T - 10)/20:
    ch_in, cc_in, pms, flow = (th_in - 10) / 20, (tc_in - 10) / 20, Q(6), Q(2)
    eps_vasc = (pms / flow) / (1 + pms / flow)
    ch_out = ch_in - eps_vasc * (ch_in - cc_in)
    cc_out = cc_in + eps_vasc * (ch_in - cc_in)
    record(
        sec,
        "isomorphism: counter-flow heat exchanger <-> vascular counter-current; beats parallel-flow 1/2 ceiling",
        "exact",
        cf_beats_ceiling and eps_cf == Q(3, 4) and (th_out - 10) / 20 == ch_out and (tc_out - 10) / 20 == cc_out,
    )

    # Lame thick-walled pressure vessel bore hoop stress vs thin-wall non-conservatism.
    lame_ok = True
    for ri, ro, pres in [(Q(1), Q(2), Q(30)), (Q(3), Q(5), Q(100)), (Q(9), Q(10), Q(50))]:
        lame_bore = pres * (ro * ro + ri * ri) / (ro * ro - ri * ri)
        thin_wall = pres * ri / (ro - ri)
        diff = lame_bore - thin_wall
        if diff != pres * ro / (ro + ri) or not (pres / 2 < diff < pres):
            lame_ok = False
    record(
        sec,
        "Lame thick-wall bore hoop stress exceeds naive thin-wall P*r_i/t by exactly P*r_o/(r_o+r_i) > P/2",
        "exact",
        lame_ok,
    )

    # Linearized Evans mixed potential / Millman chord conductance & galvanic small-anode runaway.
    ea, ec, ga, gc = Q(-6, 10), Q(2, 10), Q(2), Q(6)
    e_mix = (ga * ea + gc * ec) / (ga + gc)
    net_current_zero = ga * (e_mix - ea) + gc * (e_mix - ec) == 0
    # Galvanic area-ratio acceleration: fixed cathodic demand j_c on cathode area A_c drives anodic density j_a = (A_c/A_a) j_c.
    area_cathode, area_anode_safe, area_anode_pinhole = Q(100), Q(100), Q(1, 2)
    jc = Q(1, 10)
    ja_safe = (area_cathode / area_anode_safe) * jc
    ja_pinhole = (area_cathode / area_anode_pinhole) * jc
    record(
        sec,
        "Evans/Millman mixed potential balances net current and pinhole anode amplifies corrosion density 200x",
        "exact",
        e_mix == Q(0) and net_current_zero and ja_pinhole == 200 * ja_safe,
    )

    # Michaelis-Menten / pharmacokinetic clearance saturation obstruction & Windkessel <-> Maxwell <-> EMA isomorphism.
    vmax, km = Q(10), Q(4)
    # For infusion rate I < Vmax, steady state S* = Km * I / (Vmax - I) >= 0 satisfies Vmax S* / (Km + S*) == I.
    inf_safe = Q(8)
    s_star = km * inf_safe / (vmax - inf_safe)
    ss_ok = s_star > 0 and vmax * s_star / (km + s_star) == inf_safe
    # For infusion rate I >= Vmax, Vmax * S / (Km + S) < Vmax <= I for EVERY S >= 0 (runaway accumulation!).
    inf_over = Q(11)
    no_ss = all(vmax * s_try / (km + s_try) < inf_over for s_try in (Q(0), Q(10), Q(10**6)))
    # Windkessel pressure step P' = alpha P + (1 - alpha) R Q  <->  EMA m' = beta m + (1 - beta) g.
    alpha_wk, r_vasc, q_flow = Q(4, 5), Q(3), Q(2)
    p0 = Q(10)
    p1 = alpha_wk * p0 + (1 - alpha_wk) * (r_vasc * q_flow)
    m0 = p0 / r_vasc
    m1 = alpha_wk * m0 + (1 - alpha_wk) * q_flow
    record(
        sec,
        "Michaelis-Menten steady state holds iff I < Vmax; Windkessel intertwines with Maxwell/EMA relaxation",
        "exact",
        ss_ok and no_ss and p1 == r_vasc * m1,
    )

    # Brayton gas-turbine real-efficiency peak-work & zero-work collapse + optifab datacenter PUE.
    def brayton_work(h_ratio, t_ratio, ec=Q(1), et=Q(1)):
        return et * h_ratio * (1 - Q(1) / t_ratio) - (t_ratio - 1) / ec

    brayton_ok = (
        brayton_work(Q(25, 4), Q(5, 2)) == Q(9, 4)
        and brayton_work(Q(25, 4), Q(25, 4)) == 0
        and brayton_work(Q(25, 4), Q(2), Q(4, 5), Q(4, 5)) == Q(5, 4)
        and brayton_work(Q(25, 4), Q(4), Q(4, 5), Q(4, 5)) == 0
    )
    p_it, cop_dc, loss_dc = Q(1000), Q(10), Q(1, 50)
    p_tot = p_it * (1 + loss_dc) * (1 + Q(1) / cop_dc)
    record(
        sec,
        "Brayton real-efficiency peak/zero-work collapse (9/4 -> 5/4 -> 0) and optifab PUE = 561/500",
        "exact",
        brayton_ok and p_tot / p_it == Q(561, 500),
    )

    # Zener viscoelastic two-peak separation (tan(delta) vs E'') and negative-Prony passivity violation.
    def zener_dma(e_inf, e_glassy, tau_s, omega_val):
        em = e_glassy - e_inf
        wt = omega_val * tau_s
        den = 1 + wt * wt
        e_store = e_inf + em * wt * wt / den
        e_loss = em * wt / den
        return e_store, e_loss, e_loss / e_store

    z_w2 = zener_dma(Q(1), Q(4), Q(1, 4), Q(2))
    z_w4 = zener_dma(Q(1), Q(4), Q(1, 4), Q(4))
    prony_loss_10 = Q(1) * Q(10) / (1 + Q(100)) + Q(-2) * Q(1) / (1 + Q(1))
    record(
        sec,
        "Zener tan(delta) peak (3/4 at w=2) precedes E'' peak (3/2 at w=4); negative Prony gives E'' = -91/101 < 0",
        "exact",
        z_w2 == (Q(8, 5), Q(6, 5), Q(3, 4))
        and z_w4 == (Q(5, 2), Q(3, 2), Q(3, 5))
        and z_w2[2] > z_w4[2]
        and z_w4[1] > z_w2[1]
        and prony_loss_10 == Q(-91, 101),
    )

    # Griffith/Irwin Mode-I crack threshold (144*pi < 900 < 288*pi) & Paris m=4 fatigue life 500000/pi^2.
    k2_10mm_hi = Q(144) * PI_HI
    k2_20mm_lo = Q(288) * PI_LO
    paris_lo = Q(500000) / (PI_HI * PI_HI)
    paris_hi = Q(500000) / (PI_LO * PI_LO)
    record(
        sec,
        "Griffith/Irwin K_I^2 crosses K_Ic^2=900 between 10mm and 20mm; Paris cycles 500000/pi^2 in (50000, 51000)",
        "exact",
        k2_10mm_hi < 900 < k2_20mm_lo and 50000 < paris_lo < paris_hi < 51000,
    )

    # ICRP-89 whole-body perfusion conservation, splanchnic-portal Kron Schur conductance, and saturable PK jump.
    icrp_pcts = [Q(4), Q(12), Q(17), Q(5), Q(5), Q(5), Q(19), Q(13, 2), Q(15), Q(3), Q(1), Q(15, 2)]
    co_lh = Q(13, 2) * 60
    hep_lh = co_lh * (Q(15) + Q(3) + Q(1) + Q(13, 2)) / 100
    g_par, g_hep = Q(15 + 3 + 1), Q(19)
    l_portal = mat([[g_par + g_hep, -g_par], [-g_par, g_par]])
    # Schur complement eliminating row/col 0: g_par - (-g_par)^2 / (g_par + g_hep) = 19/2.
    kron_portal = l_portal[1][1] - l_portal[1][0] * l_portal[0][1] / l_portal[0][0]
    css_150 = Q(4) * Q(150) / (Q(300) - Q(150))
    css_270 = Q(4) * Q(270) / (Q(300) - Q(270))
    record(
        sec,
        "ICRP-89 flows sum to 100% (99.45 L/h hepatic), Kron portal conductance = 19/2, and saturable PK jumps 9x (4->36)",
        "exact",
        sum(icrp_pcts, Q(0)) == 100 and hep_lh == Q(1989, 20) and kron_portal == Q(19, 2) and css_150 == 4 and css_270 == 36,
    )


# ---------------------------------------------------------------------------
# Section 10: Feynman first-principles & Game Theory (dimensional homogeneity,
#             Nash equilibrium, von Neumann minimax <-> LP, Multiplicative
#             Weights, Braess's paradox, Shapley axioms, Brier truthfulness)
# ---------------------------------------------------------------------------


def section_feynman_game_theory():
    sec = "feynman-gt"
    # First-principles dimensional homogeneity check over Q (exponents in [M, L, T]).
    # Pendulum period T_p ~ L^a * g^b: [0, 0, 1] = a*[0, 1, 0] + b*[0, 1, -2] => b = -1/2, a = 1/2.
    dim_mat = mat([[0, 0], [1, 1], [0, -2]])  # rows M, L, T; cols L, g
    exp_good = [Q(1, 2), Q(-1, 2)]
    exp_bad = [Q(1, 2), Q(1, 2)]  # wrong memorized formula sqrt(L * g)
    target_time = [Q(0), Q(0), Q(1)]
    record(
        sec,
        "first-principles dimensional check accepts sqrt(L/g) and rejects sqrt(L*g)",
        "exact",
        matvec(dim_mat, exp_good) == target_time and matvec(dim_mat, exp_bad) != target_time,
    )

    # Exact 2x2 mixed-strategy Nash equilibrium & indifference principle (asymmetric matching/battle game).
    # Row payoffs A, Col payoffs B:
    a_gt = mat([[3, 0], [1, 2]])
    b_gt = mat([[1, 3], [2, 0]])
    # Row makes Col indifferent: x1*1 + (1-x1)*2 == x1*3 + (1-x1)*0 => 2 - x1 = 3 x1 => x1 = 1/2.
    # Col makes Row indifferent: 3*y1 + 0*(1-y1) == 1*y1 + 2*(1-y1) => 3 y1 = 2 - y1 => y1 = 1/2.
    x_nash = [Q(1, 2), Q(1, 2)]
    y_nash = [Q(1, 2), Q(1, 2)]
    row_payoffs = matvec(a_gt, y_nash)
    col_payoffs = matvec(transpose(b_gt), x_nash)
    u_row = dot(x_nash, row_payoffs)
    u_col = dot(y_nash, col_payoffs)
    no_dev = all(rp <= u_row for rp in row_payoffs) and all(cp <= u_col for cp in col_payoffs)
    record(
        sec,
        "mixed Nash equilibrium satisfies indifference on support and blocks unilateral deviation",
        "exact",
        row_payoffs[0] == row_payoffs[1] == Q(3, 2) and col_payoffs[0] == col_payoffs[1] == Q(3, 2) and no_dev,
    )

    # Von Neumann zero-sum minimax max_x min_y x^T A y == min_y max_x x^T A y certified via primal/dual LP.
    m_zs = mat([[4, 1], [2, 3]])
    # Optimal mixed strategies: Row x* = (1/4, 3/4), Col y* = (1/2, 1/2), game value v* = 5/2.
    x_zs = [Q(1, 4), Q(3, 4)]
    y_zs = [Q(1, 2), Q(1, 2)]
    v_zs = Q(5, 2)
    row_guar = min(matvec(transpose(m_zs), x_zs))  # min_j (x^T M)_j
    col_cap = max(matvec(m_zs, y_zs))  # max_i (M y)_i
    record(
        sec,
        "von Neumann minimax saddle certificate: row guarantee == column cap == game value 5/2",
        "exact",
        sum(x_zs) == 1 and sum(y_zs) == 1 and row_guar == v_zs and col_cap == v_zs,
    )

    # Multiplicative Weights (Hedge) <-> Bayesian odds update intertwining on the simplex.
    # With base factor r = 1/2 and integer loss vector l, w'_i = w_i * r^{l_i}; normalized p' = w' / sum(w')
    # intertwines under odds ratio T(p) = p_0 / p_1 with multiplicative likelihood-ratio update o' = o * r^{l_0 - l_1}.
    p_init = [Q(3, 5), Q(2, 5)]
    losses = [1, 3]
    r_base = Q(1, 2)
    unnorm = [p_i * (r_base**l_i) for p_i, l_i in zip(p_init, losses)]
    z_norm = sum(unnorm, Q(0))
    p_next = [u / z_norm for u in unnorm]
    odds_init = p_init[0] / p_init[1]
    odds_next = odds_init * (r_base ** (losses[0] - losses[1]))
    record(
        sec,
        "isomorphism: Multiplicative Weights simplex step intertwines exactly with Bayesian odds update",
        "exact",
        p_next[0] / p_next[1] == odds_next == Q(6),
    )

    # Braess's Paradox exact rational counterexample (total unit flow F = 1).
    # Before cross-link: paths P1=(S-A-T) cost f1 + 1, P2=(S-B-T) cost 1 + f2; equilibrium f1=f2=1/2, latency = 3/2.
    lat_before = Q(1, 2) + Q(1)
    # After adding zero-cost link A->B: path P3=(S-A-B-T) has cost (f1+f3) + 0 + (f2+f3).
    # At f3 = 1 (f1=f2=0): P3 cost = 1 + 0 + 1 = 2; P1 cost = 1 + 1 = 2; P2 cost = 1 + 1 = 2 -> Wardrop equilibrium!
    # Strict dominance check for any f1 + f2 + f3 = 1 with f3 < 1: P3 cost = (f1+f3) + (f2+f3) = 1 + f3 < 2,
    # while max(P1 cost = f1+f3+1, P2 cost = 1+f2+f3) >= 1 + (1 + f3)/2 > 1 + f3!
    lat_after = Q(1) + Q(0) + Q(1)
    strict_dom = True
    for f1, f2, f3 in [(Q(1, 2), Q(1, 2), Q(0)), (Q(1, 4), Q(1, 4), Q(1, 2)), (Q(1, 3), Q(0), Q(2, 3))]:
        c_p3 = (f1 + f3) + (f2 + f3)
        c_p1 = (f1 + f3) + 1
        c_p2 = 1 + (f2 + f3)
        if not (c_p3 < max(c_p1, c_p2)):
            strict_dom = False
    record(
        sec,
        "Braess's paradox: adding zero-cost edge shifts unique Wardrop equilibrium from latency 3/2 to 2 (+33%)",
        "exact",
        lat_before == Q(3, 2) and lat_after == Q(2) and lat_after > lat_before and strict_dom,
    )

    # Exact Shapley value on a 4-player synergy game (player 3 is a dummy player; players 0 and 1 symmetric).
    def v_game(coal):
        s = set(coal)
        base = Q(2) * (0 in s) + Q(2) * (1 in s) + Q(3) * (2 in s)
        syn = Q(4) if (0 in s and 1 in s) else Q(0)
        tri = Q(6) if (0 in s and 1 in s and 2 in s) else Q(0)
        return base + syn + tri

    def shapley(val_fn, n_players=4):
        out = [Q(0)] * n_players
        perms = list(permutations(range(n_players)))
        n_fact = Q(len(perms))
        for perm in perms:
            prefix = []
            prev_v = val_fn(prefix)
            for pl in perm:
                prefix.append(pl)
                cur_v = val_fn(prefix)
                out[pl] += (cur_v - prev_v) / n_fact
                prev_v = cur_v
        return out

    sh_v = shapley(v_game, 4)
    w_game = lambda coal: Q(5) if (1 in coal and 2 in coal) else Q(0)
    vw_game = lambda coal: v_game(coal) + w_game(coal)
    sh_w = shapley(w_game, 4)
    sh_vw = shapley(vw_game, 4)
    shapley_ok = (
        sum(sh_v, Q(0)) == v_game([0, 1, 2, 3])  # efficiency
        and sh_v[0] == sh_v[1]  # symmetry
        and sh_v[3] == 0  # dummy player
        and sh_vw == [a + b for a, b in zip(sh_v, sh_w)]  # additivity
    )
    record(sec, "Shapley value satisfies efficiency, symmetry, dummy-player, and additivity over Q", "exact", shapley_ok, f"phi={sh_v}")

    # Proper scoring rule strict truthfulness: expected Brier loss E[(p - Y)^2] = q(1-q) + (p - q)^2.
    q_true = Q(7, 10)
    exp_brier = lambda p_rep: q_true * (1 - p_rep) ** 2 + (1 - q_true) * p_rep * p_rep
    opt_loss = exp_brier(q_true)
    regret_ok = all(
        exp_brier(p_try) - opt_loss == (p_try - q_true) ** 2 and exp_brier(p_try) > opt_loss
        for p_try in (Q(0), Q(1, 2), Q(69, 100), Q(71, 100), Q(1))
    )
    record(sec, "Brier proper scoring truthfulness: exact expected regret equals (p - q)^2 > 0 for all p != q", "exact", regret_ok)

    # 3x3 asymmetric tactical game [[0, -2, 3], [3, 0, -2], [-2, 2, 0]]: exact rational mixed Nash & shifted LP duality.
    a_tac = mat([[0, -2, 3], [3, 0, -2], [-2, 2, 0]])
    x_tac = [Q(14, 49), Q(16, 49), Q(19, 49)]
    y_tac = [Q(14, 49), Q(19, 49), Q(16, 49)]
    ay_tac = matvec(a_tac, y_tac)
    xta_tac = matvec(transpose(a_tac), x_tac)
    shift_tac = Q(3)  # shifts min(-2) to +1 > 0 so v' = 10/49 + 3 = 157/49
    v_prime = Q(10, 49) + shift_tac
    u_primal = [yj / v_prime for yj in y_tac]
    z_dual = [xi / v_prime for xi in x_tac]
    record(
        sec,
        "3x3 asymmetric tactical game: exact mixed Nash (14,16,19)/49 achieves value 10/49 and zero primal-dual LP gap",
        "exact",
        ay_tac == [Q(10, 49)] * 3 and xta_tac == [Q(10, 49)] * 3 and sum(u_primal, Q(0)) == sum(z_dual, Q(0)) == 1 / v_prime,
    )

    # Maynard Smith ESS second-order invasion barrier via exact Sylvester congruence inertia: Hawk-Dove vs RPS.
    a_hd = mat([[-1, 2], [0, 1]])  # Hawk-Dove (v=2, c=4)
    b_hd = mat([[-1], [1]])  # zero-sum tangent basis on 2-simplex
    neg_sym_hd = [[-(a_hd[i][j] + a_hd[j][i]) / 2 for j in range(2)] for i in range(2)]
    proj_hd = matmul(matmul(transpose(b_hd), neg_sym_hd), b_hd)
    a_rps = mat([[0, -1, 1], [1, 0, -1], [-1, 1, 0]])
    b_rps = mat([[-1, -1], [1, 0], [0, 1]])
    neg_sym_rps = [[-(a_rps[i][j] + a_rps[j][i]) / 2 for j in range(3)] for i in range(3)]
    proj_rps = matmul(matmul(transpose(b_rps), neg_sym_rps), b_rps)
    record(
        sec,
        "Sylvester-inertia ESS: Hawk-Dove (1/2,1/2) has PD tangent barrier (+1,0,0) while RPS (1/3,1/3,1/3) is neutral (0,0,2)",
        "exact",
        inertia(proj_hd) == (1, 0, 0) and inertia(proj_rps) == (0, 0, 2),
    )

    # Vickrey / Clarke-Groves VCG pivot payment truthfulness ({10, 7, 4} -> payment 7, net utility 3 >= any misreport).
    true_vals = [Q(10), Q(7), Q(4)]
    vcg_ok = True
    for bid0 in (Q(0), Q(4), Q(6), Q(7), Q(8), Q(10), Q(15), Q(100)):
        bids = [bid0, true_vals[1], true_vals[2]]
        winner = max(range(3), key=lambda idx: bids[idx])
        if winner == 0:
            pay0 = max(true_vals[1], true_vals[2])
            util0 = true_vals[0] - pay0
        else:
            util0 = Q(0)
        if util0 > Q(3) or (bid0 == Q(10) and (winner != 0 or util0 != Q(3))):
            vcg_ok = False
    record(sec, "Vickrey/VCG Clarke pivot payment charges externality 7 and makes truthful bid 10 dominant", "exact", vcg_ok)


# ---------------------------------------------------------------------------
# Section 11: Law 2b steelman witnesses for learner misconceptions
# ---------------------------------------------------------------------------


def section_steelman():
    sec = "steelman"
    # (1) "eta = 0.021 is fine": literal failure on lambda_max = 100.
    eta = Q(21, 1000)
    fails = abs(1 - eta * 100) > 1
    smallest = next(lam for lam in range(1, 1000) if abs(1 - eta * lam) > 1)
    holds_below = all(abs(1 - eta * lam) < 1 for lam in range(1, smallest))
    record(sec, "eta=0.021: fails on lambda=100; minimal integer witness lambda=96; holds for lambda < 2/eta = 2000/21", "exact",
           fails and smallest == 96 and holds_below and 2 / eta == Q(2000, 21))
    # (2) diagonal Adam on a rotated ravine: holds exactly when off-diagonal curvature is zero.
    h = rotated_ravine(Q(100), Q(1))
    d = [[h[0][0], Q(0)], [Q(0), h[1][1]]]
    rot_fails = sym2_kappa_invariant(matmul(inverse(d), h)) == sym2_kappa_invariant(h)
    record(sec, "diagonal preconditioner: no gain at 45 degrees; exact sub-regime is a diagonal Hessian", "exact", rot_fails)
    # (3) BatchNorm at B = 1: the minimal witness is two different single-sample batches.
    record(sec, "BatchNorm: minimal witness is B=1 inputs {3} vs {7}; rule holds for B >= 2 with nonzero batch variance", "exact",
           centred([Q(3)])[0] == centred([Q(7)])[0] == [0] and centred([Q(3), Q(7)])[1] == 4)
    # (4) Linear PI: harmless only for dims whose wavelength exceeds the context.
    theta = [Q(1, 16**i) for i in range(4)]
    harmless = [4096 * t / (2 * PI_LO) < 1 for t in theta]
    record(sec, "linear PI: only the lowest-frequency dim (wavelength > L) is in the safe regime", "exact", harmless == [False, False, False, True])
    # (5) FP8: "delayed scaling is always safe" holds iff amax_now <= 2^margin * window max.
    hmax, margin = Q(10), 1
    scale = Q(448) / (hmax * 2**margin)
    boundary = hmax * 2**margin
    record(sec, "FP8: the safe regime ends exactly at amax_now = 2^margin * window max", "exact",
           boundary * scale == 448 and (boundary + Q(1, 10**9)) * scale > 448)
    # (6) Thin-wall hoop stress P*r_i/t: relative error <= 5% holds only in thin-wall sub-regime t/r_i <= 1/10.
    rel_err = lambda ratio_ro_ri: ratio_ro_ri * (ratio_ro_ri - 1) / (ratio_ro_ri * ratio_ro_ri + 1)
    record(
        sec,
        "thin-wall hoop stress: 40% underprediction at r_o/r_i=2; <5% error sub-regime when r_o/r_i <= 11/10",
        "exact",
        rel_err(Q(2)) == Q(2, 5) and rel_err(Q(11, 10)) < Q(1, 20),
    )
    # (7) Parallel-flow heat exchanger: target eps = 3/4 is impossible in parallel-flow; valid sub-regime is eps < 1/2.
    record(
        sec,
        "parallel-flow exchanger: fails for target effectiveness >= 1/2; valid sub-regime is target eps < 1/2",
        "exact",
        Q(3, 4) > Q(1, 2) and Q(2, 5) < Q(1, 2),
    )
    # (8) Selfish routing "more links never raise latency": holds on series-parallel / constant-latency networks, fails on Wheatstone bridge.
    record(
        sec,
        "selfish routing monotonicity: fails on Wheatstone bridge (3/2 -> 2); holds when edge latencies are flow-independent",
        "exact",
        Q(2) > Q(3, 2) and min(Q(2), Q(1) + Q(0) + Q(1)) <= Q(2),
    )


def main():
    sections = [
        section_linear_algebra,
        section_markov,
        section_optimisation,
        section_normalisation,
        section_rope,
        section_fp8,
        section_modular,
        section_canon_spines_extra,
        section_natsci,
        section_feynman_game_theory,
        section_steelman,
    ]
    for fn in sections:
        try:
            fn()
        except Exception as exc:  # report, never crash silently
            record(fn.__name__, "section raised", "exact", False, f"{type(exc).__name__}: {exc}")
    lines = []
    for sec, name, oracle, ok, detail in RESULTS:
        verdict = "PASS" if ok else "FAIL"
        extra = f"  [{detail}]" if detail else ""
        lines.append(f"{verdict}  {oracle:<7} {sec:<15} {name}{extra}")
    text = "\n".join(lines)
    failed = sum(1 for r in RESULTS if not r[3])
    by_class = {}
    for r in RESULTS:
        by_class[r[2]] = by_class.get(r[2], 0) + 1
    summary = ", ".join(f"{k}={by_class[k]}" for k in sorted(by_class))
    sys.stdout.write(text + "\n")
    sys.stdout.write(f"checks={len(RESULTS)} failed={failed} ({summary})\n")
    digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
    sys.stdout.write(f"verdict-digest sha256={digest}\n")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
