# Wrong eye or stale revision

Check the entire expected key: shot, view, revision, frame. Compare an exact key first. For a missing key, name any wrong-view or stale-revision alternatives of the same shot, and report which output frames depend on the missing key. A different shot is not a candidate even when the frame number matches. If duplicate exact keys exist, resolve their provenance before using the manifest.

A successful manifest check establishes declared dependency coverage only. It does not inspect pixels, distinguish an intentional hold from a corrupt duplicate, verify storage, prove provenance or authorize release. Decode and review replacement frames, check edges in motion, and confirm the compositor's real sampling settings.
