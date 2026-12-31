# Equations

The derivation is in the [paper](../paper/NatuPy_paper_ja.pdf) (Japanese), where the state **z** is written **q** and S is K.

SI units. The frame is fixed to the thorax: x = left, y = up, z = forward. Input: specific force **f** (gravity minus
acceleration), angular velocity **ω**, angular acceleration **α**, arm swing *p*. Output: displacement of 19 points from
standing. The coefficients of each of the 36 cases are in one file, `src/natupy/data/<volume>_<condition>.json`.
Names in `code` are the keys of that file.

## 1. Force on the tissue

At the moving centre **r** = `center` + `force`ᵀ **z**, with velocity **ṙ**:

    u = f − α × r − ω × (ω × r) − 2 ω × ṙ + (0, 9.80665, 0)

**u** is zero when standing still.

## 2. Five degrees of freedom with straps

    z̈ + C ż + S z + Σₘ nₘ [ h(nₘ·z − bₘ) − h(−bₘ) + dₘ h′(nₘ·z − bₘ) nₘ·ż ]
        = B u + E α + N (ωx², ωy², ωz², ωxωy, ωyωz, ωxωz) + P p

`stiffness` S, `damping` C, `force` B, `spin` E, `spin_squared` N, `arm` P. Twelve `straps` (direction n, slack b,
damping d) pull in one direction only, through the smooth corner h(x) = (x + √(x² + w²))/2 with w = `corner`.
They stand for skin and cloth becoming taut. Beyond |z| = `stop.radius` a stiff spring is added.
The equation is stepped semi-implicitly with steps of at most 2 ms, with the input linear between calls.

**Stronger sway.** The user parameter `softness` = s replaces S by S/s and each n by n/√s, so that tissue and straps
become softer together and the straps catch later. `damping` = c replaces C by cC and each d by cd. Sections 3 and 4 are
unchanged. At s = c = 1 the model is the one fitted to FEM; other values were not compared with FEM.

## 3. Points

Each point is a weighted sum (`readout.points.*.weights`) of

| Terms | Count |
|---|---|
| z | 5 |
| p | 1 |
| products qᵢqⱼ (i ≤ j), q = z/√(1 + (z/`bend_limit`)²) | 15 |
| p\|p\|, p² | 2 |
| ż, saturated at 0.9 m/s | 5 |
| the force of section 1 at the standing centre, 15 ms lag, saturated at 23 m/s² | 3 |

The last three rows are absent for 743.54 mL. A displacement larger than `limit` is reduced smoothly.

400 mL with a bra has additional terms (`readout400`), identified in an earlier stage of the work: arm swing and
force through lags of 16, 70 and 250 ms, and terms in z and ż.

## 4. History correction

49 combinations of the saturated inputs pass through lags of 18, 75 and 240 ms and through three 30 ms lags in series.
The 196 values are mapped to the 57 outputs by `history.weights`, and each output is limited to ±`cap_mm`.
This part is a regression (ridge) on the FEM error. It has no physical meaning, and is the part most likely to be
wrong for motion unlike the fitted motion.

## Points at rest

T, U, M, N, B are rows from top to bottom; numbers go from the inner to the outer side. **N3 is the tip.**
`SwayModel.rest` gives their standing positions, which depend on volume and condition.

## Where the coefficients come from

Nonlinear FEM of the soft tissue of one adult body (2,688 hexahedra), driven by thorax motion. Fitted motions: bowing,
twisting, squatting, landing, walking and running. For 400 mL a dance was also used. The FEM solver is not part of this
package.
