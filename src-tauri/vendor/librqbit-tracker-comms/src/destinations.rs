use std::{io, net::IpAddr, sync::Arc};

use reqwest::dns::{Addrs, Name, Resolve, Resolving};
use url::{Host, Url};

pub fn restrict_tracker_client(builder: reqwest::ClientBuilder) -> reqwest::ClientBuilder {
    // Proxy-side DNS would bypass the connector's address filter.
    builder
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .dns_resolver(Arc::new(PublicResolver))
}

struct PublicResolver;

impl Resolve for PublicResolver {
    fn resolve(&self, name: Name) -> Resolving {
        Box::pin(async move {
            let addresses: Vec<_> = tokio::net::lookup_host((name.as_str(), 0))
                .await?
                .filter(|address| public_ip(address.ip()))
                .collect();
            if addresses.is_empty() {
                return Err(io::Error::new(
                    io::ErrorKind::PermissionDenied,
                    "tracker has no public IP address",
                )
                .into());
            }
            Ok(Box::new(addresses.into_iter()) as Addrs)
        })
    }
}

pub(crate) fn public_tracker_host(url: &Url) -> bool {
    match url.host() {
        Some(Host::Ipv4(ip)) => public_ip(ip.into()),
        Some(Host::Ipv6(ip)) => public_ip(ip.into()),
        Some(Host::Domain(name)) => !name.trim_end_matches('.').eq_ignore_ascii_case("localhost"),
        None => false,
    }
}

pub(crate) fn public_ip(ip: IpAddr) -> bool {
    match ip.to_canonical() {
        IpAddr::V4(ip) => !matches!(
            ip.octets(),
            [0 | 10 | 127 | 224..=255, ..]
                | [100, 64..=127, ..]
                | [169, 254, ..]
                | [172, 16..=31, ..]
                | [192, 168, ..]
                | [192, 0, 0 | 2, _]
                | [192, 88, 99, _]
                | [198, 18 | 19, ..]
                | [198, 51, 100, _]
                | [203, 0, 113, _]
        ),
        IpAddr::V6(ip) => matches!(ip.segments(), [0x2000..=0x3fff, ..])
            && !matches!(
                ip.segments(),
                [0x2001, 0..=0x01ff | 0x0db8, ..] | [0x2002, ..] | [0x3fff, ..]
            ),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_public_addresses_are_accepted() {
        for address in [
            "0.0.0.0", "10.0.0.1", "100.64.0.1", "127.0.0.1", "169.254.1.2",
            "172.31.255.255", "192.168.0.1", "224.0.0.1", "::1", "fc00::1",
            "fe80::1", "::ffff:192.168.1.1", "2001:db8::1", "2002::1",
        ] {
            assert!(!public_ip(address.parse().unwrap()), "{address}");
        }
        for address in ["1.1.1.1", "8.8.8.8", "2606:4700::1111", "::ffff:8.8.8.8"] {
            assert!(public_ip(address.parse().unwrap()), "{address}");
        }
    }

    #[tokio::test]
    async fn http_dns_resolver_rejects_loopback_results() {
        let localhost = "localhost".parse::<Name>().unwrap();
        assert!(PublicResolver.resolve(localhost).await.is_err());
    }

    #[test]
    fn blocks_nonpublic_literal_tracker_urls() {
        for url in ["http://localhost./announce", "https://127.0.0.1/", "udp://[::1]:80"] {
            assert!(!public_tracker_host(&Url::parse(url).unwrap()), "{url}");
        }
        assert!(public_tracker_host(&Url::parse("https://tracker.example/announce").unwrap()));
    }
}
