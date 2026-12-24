# Building it yourself

1. **Launch Interactive Menu**: Manage Rust and Android toolchains or bundle installers via `python scripts/menu.py`.
2. **Compile Native Targets**: Build the desktop companion crate (`owlmic-app`) or Android APK cleanly with Cargo and Gradle.
3. **Run Pre-Flight Verification**: Validate repository invariants, Rust formatting/clippy/tests, and Android lint suites before committing.

```bash
python scripts/menu.py

cargo build --release --manifest-path desktop/Cargo.toml -p owlmic-app
./android/gradlew -p android assembleDebug

python scripts/core/verify-repo-invariants.py
python scripts/core/check.py
```
