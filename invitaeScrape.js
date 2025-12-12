import puppeteer from "puppeteer";
import XLSX from "xlsx";
import chalk from "chalk";

async function scrapeInvitae(url) {
    const browser = await puppeteer.launch({
        headless: false,
        args: ["--start-maximized"],
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });

    await page.goto(url, { waitUntil: "networkidle2" });

    // Click "Select all" if present
    const selectAllSelector = '[data-testid="select-all"]';
    if (await page.$(selectAllSelector)) {
        await page.click(selectAllSelector);
    }

    // Click "Show all genes" button
    await page.waitForSelector('[data-testid="show-all-genes"]');
    await page.click('[data-testid="show-all-genes"]');

    // Wait until button text becomes "Collapse genes"
    await page.waitForFunction(() => {
        const btn = document.querySelector('[data-testid="show-all-genes"]');
        return btn && btn.textContent.trim() === "Collapse genes";
    });

    // Extract gene names
    const genes = await page.$$eval(
        '[data-testid="gene-tile-item-wrapper"]',
        (items) => items.map((i) => i.textContent.trim())
    );

    await browser.close();
    return genes;
}

(async () => {
    const urls = [
        "https://www.invitae.com/en/physician/tests/06102/",
        "https://www.invitae.com/en/physician/tests/98003/",
        "https://www.invitae.com/en/physician/tests/03401/",
    ];

    const uniqueGenesSet = new Set();
    const duplicatesMap = {}; // { gene: [urls...] }
    const geneCounts = [];

    for (const url of urls) {
        console.log(chalk.blue("Scraping:", url));
        const genes = await scrapeInvitae(url);
        console.log(chalk.green(` → Found ${genes.length} genes for ${url}\n`));
        geneCounts.push({ url, count: genes.length });

        for (const gene of genes) {
            if (uniqueGenesSet.has(gene)) {
                // Add duplicate to map
                if (!duplicatesMap[gene]) duplicatesMap[gene] = [];
                duplicatesMap[gene].push(url);
            } else {
                uniqueGenesSet.add(gene);
                duplicatesMap[gene] = [url]; // first occurrence
            }
        }
    }

    // Separate duplicates and unique genes
    const uniqueGenes = [];
    const duplicateGenes = [];

    for (const [gene, geneUrls] of Object.entries(duplicatesMap)) {
        if (geneUrls.length === 1) {
            uniqueGenes.push([gene, geneUrls[0]]);
        } else {
            duplicateGenes.push([gene, geneUrls.join(", ")]);
        }
    }

    // Log summary
    console.log(chalk.red("==== SUMMARY ===="));
    geneCounts.forEach(({ url, count }) => {
        console.log(`${url} → ${count} genes`);
    });
    console.log(chalk.green(`TOTAL UNIQUE GENES: ${uniqueGenes.length}`));
    console.log(chalk.green(`TOTAL DUPLICATE GENES: ${duplicateGenes.length}`));

    if (duplicateGenes.length > 0) {
        console.log(chalk.red("\n⚠ Duplicate genes found:"));
        duplicateGenes.forEach(([gene, urls]) => {
            console.log(`${gene} → ${urls}`);
        });
    }

    // Save unique genes to Excel
    const wb = XLSX.utils.book_new();
    const wsUnique = XLSX.utils.aoa_to_sheet(
        [["Gene", "URL"]].concat(uniqueGenes)
    );
    XLSX.utils.book_append_sheet(wb, wsUnique, "Unique Genes");

    // Save duplicate genes to Excel
    const wsDup = XLSX.utils.aoa_to_sheet(
        [["Gene", "URLs"]].concat(duplicateGenes)
    );
    XLSX.utils.book_append_sheet(wb, wsDup, "Duplicate Genes");

    XLSX.writeFile(wb, "invitae_genes_full.xlsx");
    console.log(
        chalk.green(
            "\nSaved invitae_genes_full.xlsx with both unique and duplicate genes"
        )
    );
})();
