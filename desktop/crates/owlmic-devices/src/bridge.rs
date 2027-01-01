//! Owlmic virtual mic bridge endpoint names and matching.

pub const BRIDGE_ENDPOINTS: [&str; 2] = [owlmic_ui::names::BRIDGE_DEVICE, "CABLE Input"];

pub fn is_virtual_bridge_name(name: &str) -> bool {
    let trimmed = name.trim();
    BRIDGE_ENDPOINTS
        .iter()
        .any(|endpoint| matches_bridge_endpoint(trimmed, endpoint))
}

fn matches_bridge_endpoint(trimmed: &str, endpoint: &str) -> bool {
    let Some((prefix, rest)) = trimmed.split_at_checked(endpoint.len()) else {
        return false;
    };
    prefix.eq_ignore_ascii_case(endpoint)
        && (rest.is_empty() || (rest.starts_with(" (") && rest.ends_with(')')))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_exact_case_and_whitespace() {
        assert!(is_virtual_bridge_name("Owlmic Bridge"));
        assert!(is_virtual_bridge_name("owlmic bridge"));
        assert!(is_virtual_bridge_name("OWLMIC BRIDGE"));
        assert!(is_virtual_bridge_name("CABLE Input"));
        assert!(is_virtual_bridge_name("cable input"));
        assert!(is_virtual_bridge_name("  CABLE Input  "));
        assert!(is_virtual_bridge_name("\tOwlmic Bridge\n"));
    }

    #[test]
    fn matches_parenthesized_suffix() {
        assert!(is_virtual_bridge_name(
            "CABLE Input (VB-Audio Virtual Cable)"
        ));
        assert!(is_virtual_bridge_name("Owlmic Bridge (2)"));
    }

    #[test]
    fn rejects_other_devices_and_partial_matches() {
        assert!(!is_virtual_bridge_name("Speakers"));
        assert!(!is_virtual_bridge_name("EK220Q H3"));
        assert!(!is_virtual_bridge_name("Realtek(R) Audio"));
        assert!(!is_virtual_bridge_name(""));
        assert!(!is_virtual_bridge_name("   "));
        assert!(!is_virtual_bridge_name("CABLE Output"));
        assert!(!is_virtual_bridge_name("CABLE Input Pro"));
        assert!(!is_virtual_bridge_name("CABLE Input (VB-Audio) extra"));
        assert!(!is_virtual_bridge_name("Headphones (Owlmic)"));
        assert!(!is_virtual_bridge_name("My CABLE Input"));
    }

    #[test]
    fn handles_multibyte_utf8_boundary_without_panic() {
        assert!(!is_virtual_bridge_name("éééééééé"));
    }
}
