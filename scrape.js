import fetch from "node-fetch";
import * as cheerio from "cheerio";
import XLSX from "xlsx";

// ---------------------------------------
// 1. PanelApp API scraper
// ---------------------------------------
async function getPanelAppGenes(panelId) {
    const url = `https://panelapp.genomicsengland.co.uk/api/v1/panels/${panelId}/`;
    const res = await fetch(url);
    const data = await res.json();
    return data.genes.map((g) => g.gene_data.gene_symbol);
}

// ---------------------------------------
// 2. HTML scraper (for sites without API)
// ---------------------------------------
async function scrapeHTML(url, selector) {
    const html = await (await fetch(url)).text();
    const $ = cheerio.load(html);

    const genes = [];
    $(selector).each((i, el) => {
        const text = $(el).text().trim();
        if (text.match(/^[A-Za-z0-9-]+$/)) {
            genes.push(text);
        }
    });

    return genes;
}

// ---------------------------------------
// MAIN FUNCTION
// ---------------------------------------
async function main() {
    let allGenes = [];

    // ---- YOUR SOURCES ----
    const panel467 = await getPanelAppGenes(467);
    const panel402 = await getPanelAppGenes(402);

    // EXAMPLE placeholder selectors – we will refine them together
    const fulgent = await scrapeHTML(
        "https://www.fulgentgenetics.com/Metabolism-Comprehensive",
        ".gene-list li"
    );

    const blueprint = await scrapeHTML(
        "https://blueprintgenetics.com/tests/panels/metabolic-disorders/comprehensive-metabolism-panel/",
        ".gene-item"
    );

    const prevention = await scrapeHTML(
        "https://www.preventiongenetics.com/testInfo?val=Comprehensive+Epilepsy+and+Seizure+Panel",
        ".gene"
    );

    // ---- CONCATENATE ALL GENE LISTS ----
    allGenes = [
        ...panel467,
        ...panel402,
        ...fulgent,
        ...blueprint,
        ...prevention,
    ];

    // ---- REMOVE DUPLICATES ----
    allGenes = [...new Set(allGenes)];

    // ---- SAVE AS EXCEL ----
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(allGenes.map((g) => [g]));
    XLSX.utils.book_append_sheet(wb, ws, "Genes");

    XLSX.writeFile(wb, "all_genes.xlsx");

    console.log("Saved all_genes.xlsx with", allGenes.length, "unique genes");
}

main();
