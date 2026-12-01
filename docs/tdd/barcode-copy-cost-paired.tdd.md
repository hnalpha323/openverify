# The barcode frame's copy cost, measured against the crop's in pairs

`BarcodeSideCostTest` "the copy of the barcode frame is cheaper than the copy of a full-resolution guide crop" (KP10-21, review F11) failed on a shared CI runner (PR #32, run 46562186702, `BarcodeSideCostTest.kt:78`) with no change to the Android code.

## RED

The test measured each copy in its own `CpuCost.relative` run, as a median ratio to the reference loop, and compared the two medians. The copies take about a millisecond each, 1.2 to 1.5 times apart (`phase10-integration-10c.tdd.md`), so a change in the runner's load between the two runs could swap them:

```text
BarcodeSideCostTest > the copy of the barcode frame is cheaper than the copy of a full-resolution guide crop() FAILED
    org.opentest4j.AssertionFailedError at BarcodeSideCostTest.kt:78
2764 tests completed, 1 failed
```

## GREEN

The two copies are now measured against each other: 31 pairs after 5 warm-ups, the frame and the crop back to back on one thread in alternating order, and the median pair's ratio must be under 1. Rule 6 still holds (CPU time, as a ratio, never milliseconds), and the claim is the same.

Three runs on a WSL host (`./gradlew :openverify-sdk:testAndroidHostTest --tests "dev.openverify.sdk.camera.BarcodeSideCostTest" --rerun`):

```text
copy CPU ms (median pair of 31): frame 1280x960 0.898; guide crop 1670x1053 of 1856x1392 1.362; the frame at 0.66 times the crop
copy CPU ms (median pair of 31): frame 1280x960 0.959; guide crop 1670x1053 of 1856x1392 1.344; the frame at 0.71 times the crop
copy CPU ms (median pair of 31): frame 1280x960 0.852; guide crop 1670x1053 of 1856x1392 1.211; the frame at 0.70 times the crop
BUILD SUCCESSFUL
```
