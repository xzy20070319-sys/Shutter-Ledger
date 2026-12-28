# Reverse playback and freeze exceptions

At speed -1 reverse the entire signed time offset, including the shutter tap. With anchor zero, unit frame rates and a single tap at +1/4, output 0 samples -1/4. Its lower neighbour is -1, not zero: divide toward negative infinity, not toward zero. Needs are -1 at 1/4 and 0 at 3/4.

At speed zero, every tap returns to the integral anchor. Several output frames can therefore depend on just one source frame. This is a planned hold, not evidence that a file was dropped. At integral sample positions never require a zero-weight neighbour.

For speed ramps, optical flow, higher order filters, asymmetric exposure weighting, automatic clamps or mixed-rate segments, do not extrapolate this model. Request the compositor's source sample coordinates and weights instead.
