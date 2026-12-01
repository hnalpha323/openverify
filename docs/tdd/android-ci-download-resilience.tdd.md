# Android CI: a dependency cache that keeps up, and longer download retries

The `android` job failed on main after pull request #24's merge (run 46651930192) and passed when re-run, with no code change:

```text
> Could not download nativeruntime-dist-compat-1.0.19.jar (org.robolectric:nativeruntime-dist-compat:1.0.19)
   > Could not GET 'https://repo.maven.apache.org/maven2/org/robolectric/nativeruntime-dist-compat/1.0.19/nativeruntime-dist-compat-1.0.19.jar'.
      > Received status code 429 from server: Too Many Requests
```

Earlier runs in the same week failed the same way, on Maven Central 429s and an unresolved `junit:junit:4.13.2`, and each passed on a re-run.

## Cause

- **The cache never grew.** The same run restored the Gradle cache on an exact key (`setup-java-Linux-x64-gradle-4479f035…`, 622 MB, saved from main). `actions/setup-java` with `cache: gradle` saves only when the exact key missed. Whatever the first run on a key did not download was therefore fetched from Maven Central by every later run, until the build files changed. This test dependency was one of those artifacts.
- **Gradle's retries were too short.** Gradle 9.8.2 retries a 429, a 5xx or a timeout (`NetworkingIssueVerifier.isTransientClientError`). The defaults are 3 attempts, 1 s and then 2 s apart (`NetworkOperationBackOffAndRetry`), which is too short to wait out Maven Central's rate limit.

## Change

In `.github/workflows/ci.yml`, both Android jobs (`android` and `android-instrumented`) change in the same way:

- **No setup-java cache.** `actions/setup-java` no longer caches. `gradle/actions` stays unused because of its proprietary caching component (`THIRD_PARTY_LICENSES.md`).
- **Restore.** `actions/cache/restore` restores `~/.gradle/caches`, `~/.gradle/wrapper` and `~/.m2/repository`, which holds Robolectric's runtime jars.
  - The key is the build files' hash plus the run id.
  - It restores the newest entry for the same build files, or failing that any entry (`restore-keys`).
- **Longer retries.** A step adds `systemProp.org.gradle.internal.network.retry.max.attempts=7` and `systemProp.org.gradle.internal.network.retry.initial.backOff=2000` to `~/.gradle/gradle.properties`. That allows waits of up to 126 s in all.
  - The same step records a hash of the cached dependency files' names.
- **Save.**
  - **When:** `actions/cache/save` saves under the restore's primary key, only on a push to main.
  - **Also after a failure:** it saves after a failed step too (`!cancelled()`), so what a failed run downloaded is kept.
  - **Only on change:** it saves only when the list of dependency files changed.
  - **Pull requests** read main's entries.
- **Separate keys.** The instrumented job adds `-device` to its key, so the two jobs of one run never save the same entry.
- **Wrapper checksum.** The `curl` that reads the wrapper JAR's checksum retries 5 times.

`codeql.yml`'s `analyze-java-kotlin` must copy the android job's setup steps (`infra/tests/codeql-workflow.test.sh`). It takes the same wrapper check, `setup-java` without a cache, the restore and the retry step. It never saves: a CodeQL run does not write the cache that `ci.yml` reads.

## RED

These are the new checks in `infra/tests/ci-workflow.test.sh`, run against main's `ci.yml` (WSL, actionlint 1.7):

```text
FAIL - android: setup-java does not cache Gradle (the job's own restore and save do) ([{'distribution': 'temurin', 'java-version': '21', 'cache': 'gradle', ...}])
FAIL - android: restores ~/.gradle/caches, ~/.gradle/wrapper and ~/.m2/repository ({})
FAIL - android: the restore falls back to the newest entry for the same build files, then any ([])
FAIL - android: Gradle retries a download 7 times from 2 s
FAIL - android: the restore and the retry settings come before the first Gradle call
FAIL - android: saves the same paths under the restore's primary key ({})
FAIL - android: saves only from a push to main, also after a failed step, and only when the files changed
FAIL - android-instrumented: (the same seven)
FAIL - android and android-instrumented save under different keys ({'android': '', 'android-instrumented': ''})
# 548 passed, 15 failed, 0 skipped
```

## GREEN

```text
ok   - android: setup-java does not cache Gradle (the job's own restore and save do)
ok   - android: the retry step writes both properties and lists the cached files on an empty home
ok   - android-instrumented: saves only from a push to main, also after a failed step, and only when the files changed
ok   - android and android-instrumented save under different keys
ok   - actions/cache/restore@55cc8345863c7cc4c66a329aec7e433d2d1c52a9 is pinned to a full commit SHA
# 571 passed, 0 failed, 0 skipped
```

The retry step's script is run as the runner runs it, against an empty `HOME`. It writes both properties and outputs a 64-character file-list hash.

### CodeQL

On this pull request's first push, the supply-chain job's `codeql-workflow.test.sh` failed (run 46670155809). `codeql.yml` still had the old wrapper check and `setup-java`'s cache, and the test requires both to match ci.yml's android job. Four new checks were added, three of which fail against main's `codeql.yml`, along with the two copy checks that already failed:

```text
FAIL - analyze-java-kotlin: verifies the Gradle wrapper JAR against services.gradle.org, copied from ci.yml's android job and pinned the same way
FAIL - analyze-java-kotlin: sets up Temurin 21 (actions/setup-java), copied from ci.yml's android job and pinned the same way
FAIL - analyze-java-kotlin: restores the Gradle and Robolectric dependency cache, copied from ci.yml's android job and pinned the same way
FAIL - analyze-java-kotlin: retries dependency downloads 7 times from 2 s, copied from ci.yml's android job and pinned the same way
FAIL - analyze-java-kotlin: the cache and the retries are set up before the build
# 95 passed, 5 failed, 0 skipped
```

With `codeql.yml` updated, the CodeQL test passes 102 of 102. That includes "never saves a cache", actionlint, and zizmor (no findings, 2 suppressed, as on main). The ci.yml test still passes 571 of 571.

On that first push, the android job (14m55s) and android-instrumented (19m14s) both passed from an empty `gradle-deps-` cache.

`zizmor .github/workflows/ci.yml` reports 15 findings before and after the change (11 low, 4 suppressed), none of them new.

## Not verified here

- **The save on main.** setup-java's old entries cannot seed the new key, because they were saved with other paths, so the cache version differs. This pull request's own run and the first push to main after the merge therefore start cold and download everything, with the longer retries. That push saves the first `gradle-deps-` entry; later runs restore it and save again only when a dependency file is added or removed.
- **Retries against a real 429.** Whether the longer retries are enough during a sustained Maven Central rate limit shows only in CI. The job's log prints Gradle's retry lines at `--info` only.
