pub fn should_silence_loopback(user_muted: bool, owlmic_muted: bool) -> bool {
    user_muted && !owlmic_muted
}

pub fn next_endpoint_muted(current: bool, event_muted: bool, is_owlmic_context: bool) -> bool {
    if !is_owlmic_context {
        event_muted
    } else if !event_muted {
        false
    } else {
        current
    }
}

#[cfg(test)]
mod tests {
    use super::{next_endpoint_muted, should_silence_loopback};

    #[test]
    fn should_silence_loopback_matrix() {
        assert!(!should_silence_loopback(false, false));
        assert!(should_silence_loopback(true, false));
        assert!(!should_silence_loopback(true, true));
        assert!(!should_silence_loopback(false, true));
    }

    #[test]
    fn next_endpoint_muted_matrix() {
        assert!(!next_endpoint_muted(false, false, false));
        assert!(next_endpoint_muted(false, true, false));
        assert!(!next_endpoint_muted(true, false, false));
        assert!(next_endpoint_muted(true, true, false));
        assert!(!next_endpoint_muted(false, false, true));
        assert!(!next_endpoint_muted(false, true, true));
        assert!(!next_endpoint_muted(true, false, true));
        assert!(next_endpoint_muted(true, true, true));
    }
}
