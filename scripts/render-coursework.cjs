/* eslint-disable @typescript-eslint/no-require-imports */
const { spawnSync } = require("node:child_process");
const { mkdtemp, readFile, rm, rmdir } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

async function main() {
  const root = join(__dirname, "..");
  const directory = await mkdtemp(join(tmpdir(), "trippilot-report-"));
  const source = join(directory, "report.html");
  const output = join(root, "docs", "TripPilot_Report.pdf");
  let browser;
  try {
    const python = process.env.TRIPPILOT_PYTHON || (process.platform === "win32" ? "python" : "python3");
    const generator = spawnSync(python, [join(__dirname, "make-coursework.py"), source], { cwd: root, stdio: "inherit" });
    if (generator.error) throw generator.error;
    if (generator.status !== 0) throw new Error("The report source failed validation.");
    const executablePath = process.env.TRIPPILOT_BROWSER;
    browser = await chromium.launch(executablePath ? { executablePath } : {});
    const page = await browser.newPage();
    await page.goto(pathToFileURL(source).href);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((image) => image.decode()));
    });
    const font = "font-family: Times New Roman, serif; font-size: 10px; text-align:center; width:100%; color:#42554d";
    await page.pdf({
      path: output, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true,
      tagged: true, outline: true, headerTemplate: "<div></div>",
      footerTemplate: `<div style="${font}">TripPilot coursework · <span class="pageNumber"></span> of <span class="totalPages"></span></div>`,
    });
    const contents = (await readFile(output)).toString("latin1");
    const count = (contents.match(/\/Type\s*\/Page\b/g) ?? []).length;
    if (!contents.startsWith("%PDF-") || count < 10) throw new Error("The report PDF is incomplete.");
    console.log(`Created ${count}-page TripPilot_Report.pdf with a clickable contents page.`);
  } finally {
    await browser?.close();
    await rm(source, { force: true });
    await rmdir(directory);
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
