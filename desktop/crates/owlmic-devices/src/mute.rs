pub fn should_silence_loopback(user_muted: bool, owlmic_muted: bool) -> bool {
    user_muted && !owlmic_muted
}

#[cfg(test)]
mod tests {
    use super::should_silence_loopback;

    #[test]
    fn should_silence_loopback_matrix() {
        assert!(!should_silence_loopback(false, false));
        assert!(should_silence_loopback(true, false));
        assert!(!should_silence_loopback(true, true));
        assert!(!should_silence_loopback(false, true));
    }
}
