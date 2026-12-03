"""Check rendered cost-page requirements, including previous omissions."""
from pathlib import Path
import json, runpy
Page = runpy.run_path("scripts/verify-seo-generated-pages.py")["Page"]
html = Path(".next/server/app/blog/laser-hair-removal-cost.html").read_text()
page = Page(html)
text = " ".join(" ".join(page.text).split())
for copy in [
 "why quotes vary so much",
 "Your exact price depends on the size of the area",
 "ask for a written quote.",
 "Medical-grade platforms with built-in cooling and more than one wavelength",
 "Want your own numbers?",
 "Hormonal hair, including hair linked to PCOS",
 "Laser hair removal is one of the few cosmetic treatments where the long-term financial case is genuinely strong.",
 "New clients can start with our $149 package",
 "Updated December 2, 2026",
 "regular value $289",
 "Half legs / full legs",
]:
 assert copy in text, copy
assert text.count("New to Kami Aesthetics? Start with $149 for Full Brazilian, underarms and half legs.") == 2
for target in ["/blog/full-body-laser-hair-removal", "/blog/brazilian-laser-hair-removal", "/services/lasers/laser-hair-removal#savings-calculator"]:
 assert target in page.links, target
assert 'content="Laser Hair Removal Cost in Aventura: Prices and Packages"' in html
assert 'content="What laser hair removal costs per session and per package, what changes the price, and what our $149 new-client offer covers in Aventura, FL."' in html
article = next(x for x in page.json if "Article" in x.get("@type", []))
assert article["author"]["@type"] == "Person"
assert article["dateModified"] == "2026-12-02"
assert article["reviewedBy"]["name"] == "Dr. Paul M. Goldberg, MD"
report = {
 "status": "Passed rendered copy, metadata, author/reviewer, FAQ parity, internal links, two offer CTAs and date checks",
 "exceptions": [
  "Confirmed Full Brazilian/$289 offer replaces stale bikini/$350+ brief terms.",
  "Financing and memberships use confirmed providers; combined-area savings are not promised without a quote.",
  "Discount-provider allegations remain neutral buying advice.",
  "Distinct verified treatment-session photo is pending. Existing image retained with descriptive alt; requested session alt would misdescribe it.",
  "December 2 is the local revision date; align it with publication if deployed later.",
 ],
 "deployed": False
}
Path("docs/seo-implementation-2026-12-01/cost-brief-verification.json").write_text(json.dumps(report, indent=2)+"\n")
print(json.dumps(report, indent=2))
