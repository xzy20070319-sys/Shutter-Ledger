# Missing shutter handles despite matching frame count

A farm delivered four files for four expected source numbers. All centre samples for two outputs resolve. Do not clear the shot yet. Test every tap contributing nonzero weight, not only frame centres or range endpoints.

In the synthetic left-eye v7 job, output 0 needs source frames 1000, 1001 and 1002. Output 1 needs 1001, 1002 and 1003. Request left-eye v7 frame 1000 for output 0 and left-eye v7 frame 1003 for output 1. The 1000 on disk is right-eye v7. The 1003 is left-eye v6. Neither is a substitute. Reuse the two middle frames, then recheck both outputs.

This advice assumes two equally weighted shutter samples at -1/4 and +1/4 output frames, linear temporal interpolation, and no automatic edge holds. Confirm these assumptions before asking for a rerender. Never infer a tap pattern from an advertised shutter angle alone.
