const { expect } = require('@playwright/test');

async function expectNoHorizontalOverflow(page) {
    const layout = await page.evaluate(() => {
        const viewportWidth = window.innerWidth;
        const outside = rect => rect.width > 0 && (rect.left < 0 || rect.right > viewportWidth);
        const selector = element => element.id ? '#' + element.id
            : element.tagName.toLowerCase() + (element.className ? '.' + String(element.className).trim().split(/\s+/).join('.') : '');
        const elements = Array.from(document.querySelectorAll('body *'))
            .filter(element => outside(element.getBoundingClientRect()))
            .map(element => {
                const rect = element.getBoundingClientRect();
                return { selector: selector(element), left: rect.left, right: rect.right };
            });
        const text = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (!node.textContent.trim() || !node.parentElement.getClientRects().length) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            for (const rect of range.getClientRects()) {
                if (outside(rect)) text.push({ selector: selector(node.parentElement), left: rect.left, right: rect.right });
            }
        }
        return { viewportWidth, documentWidth: document.documentElement.scrollWidth, elements, text };
    });
    expect(layout.documentWidth, JSON.stringify(layout, null, 2)).toBeLessThanOrEqual(layout.viewportWidth);
}

module.exports = { expectNoHorizontalOverflow };
