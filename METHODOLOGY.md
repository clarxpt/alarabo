# Educational calculation model (version 3)

The output is an illustrative exposure proxy in µSv, not a validated effective dose quantity.

    D = R × t × (1 m / d)² × A × exp(-8x)

| Symbol | Meaning                                                                                                                                                                                                                  |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R      | Illustrative reference rate at 1 m, µSv/min: orthopaedics 8, cardiology 15, vascular 12, URS 4, pain 3, central venous catheter 2. Uncalibrated presets, not guideline dose rates or conversions from patient air kerma. |
| t      | Fluoroscopy time, minutes                                                                                                                                                                                                |
| d      | Horizontal distance from the isocentre, metres (minimum 0.5 m)                                                                                                                                                           |
| A      | C-arm angulation factor for the person's position (below)                                                                                                                                                                |
| x      | Apron lead equivalence, mm. The coefficient 8/mm is illustrative.                                                                                                                                                        |

## Geometry

The schematic is a plan view. The patient is supine with the head to the left of the screen, so the patient's right side is at the bottom. In PA 0° the X-ray tube is under the table, directly below the detector. LAO moves the detector towards the patient's left and the tube towards the right; cranial moves the detector towards the head.

## Angulation factor

Relative to PA 0°/0°, for a person on the patient's right (the usual operator position):

- Towards LAO: linear from 1 to 10.6 at LAO 100°.
- From PA to RAO 20°: 1. The source reports the minimum around RAO 20° but its abstract gives no value, so the model does not claim a reduction.
- Beyond RAO 20°: linear from 1 to 2.4 at RAO 100°.
- Cranial or caudal: linear from 1 to 2.5 at 30°, multiplied by the oblique factor.

For a person on the patient's left the oblique curve is mirrored (LAO and RAO swap). Between the two sides, including the head and foot ends, the model blends both curves according to the lateral position.

There is no separate tube-side or detector-side factor. In PA, both sides receive the same value at the same distance; differences appear only with angulation.

## Assumptions that are not validated

- Mirroring the curve to the patient's left. The source measured one operator position.
- Linear interpolation between published endpoints.
- Multiplying the oblique and cranial/caudal factors.
- Applying cardiology measurements to other procedures.
- The position blend at intermediate angles around the table.

The radial heat map is illustrative only. Thyroid collars and lead glasses protect particular organs; no global numerical reduction is assigned. Display categories at 5 and 20 µSv are pedagogical, not safety limits.

## Reference values

The 20 mSv annual effective-dose limit is shown solely as a numerical educational reference, not an allowable exposure budget. Chest X-ray (20 µSv) and natural background (3 mSv/year illustrative scenario) are reference values, not calculated equivalents. Saved scenarios are not personal dose records. Scenarios saved with an earlier model version are marked and excluded from the sum.

## Validation needed

Trace each preset to measurements or published data with matching geometry, equipment, beam quality and dose quantity. Validate using appropriate dosimetry and medical physics expertise. Test sensitivity and uncertainty before making quantitative claims. Software unit tests verify arithmetic only, not physical validity.
