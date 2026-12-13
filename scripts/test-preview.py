"""Run with: python3 scripts/test-preview.py PATH-TO-PREVIEW [CHROMIUM-PATH]"""
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
path = Path(sys.argv[1]).resolve().as_uri() if not sys.argv[1].startswith("http") else sys.argv[1]
program = sys.argv[2] if len(sys.argv) > 2 else None
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=program, args=["--no-sandbox"])
    for width in (360, 390, 1440):
        page = browser.new_page(viewport={"width": width, "height": 840})
        errors = []
        external = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("request", lambda request: external.append(request.url) if request.url.startswith("https") else None)
        page.goto(path)
        grid = page.locator("#grid .card")
        expect(grid).to_have_count(24)
        if width < 400:
            assert page.locator("#grid").evaluate("el=>getComputedStyle(el).gridTemplateColumns.split(' ').length") == 2
            a,b,c = [grid.nth(i).bounding_box() for i in range(3)]
            assert a["x"]+a["width"] <= b["x"] and b["x"]+b["width"] <= width
            assert c["y"] >= max(a["y"]+a["height"], b["y"]+b["height"])
            assert page.evaluate("document.documentElement.scrollWidth") == width
        page.get_by_role("button",name="24 tema daha göster").click()
        expect(grid).to_have_count(48)
        page.get_by_role("button",name="Tümü",exact=True).click()
        data=json.loads(page.locator("#gallery-data").text_content())
        late = next(x for x in reversed(data["faces"]) if x["linkType"]=="search" and len(x["title"])>10
                    and x["title"] not in {r["title"] for r in data["faces"][:24]})
        page.locator("#search").fill(late["title"])
        expect(grid.get_by_text(late["title"],exact=True).first).to_be_visible()
        page.locator("#sort").select_option("name")
        expect(grid.get_by_text(late["title"],exact=True).first).to_be_visible()
        if width < 400:
            assert page.locator("#grid").evaluate("el=>getComputedStyle(el).gridTemplateColumns.split(' ').length") == 2
        grid.get_by_text(late["title"],exact=True).first.click()
        expect(page.locator("#detail")).to_be_visible()
        assert "search?" in page.locator("#play-link").get_attribute("href")
        page.locator("#detail-favorite").click()
        page.keyboard.press("Escape")
        page.reload()
        page.get_by_role("button",name="Favoriler",exact=True).click()
        expect(grid).to_have_count(1)
        expect(grid.get_by_text(late["title"],exact=True)).to_be_visible()
        page.get_by_role("button",name="Play linkli",exact=True).click()
        grid.first.locator(".open-card").click()
        assert "apps/details?id=" in page.locator("#play-link").get_attribute("href")
        page.keyboard.press("Escape")
        assert not errors and not external, (errors, external)
        if width == 390:
            page.get_by_role("button",name="Temalar",exact=True).click()
            page.screenshot(path="/tmp/saat-gallery-mobile.png")
        page.close()
    browser.close()
print("Geçti: 360/390 px ve masaüstü, 24/48 kart, tam arşiv araması, sıralama, favoriler, bağlantı türleri, sıfır dış istek.")
