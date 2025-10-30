import React, { useState } from "react";

export default function App() {
  const [files, setFiles] = useState([]);
  const [records, setRecords] = useState([]);
  const [annualPages, setAnnualPages] = useState(19000);
  const [fixedCostPerYear, setFixedCostPerYear] = useState(2000);
  const [tonerBlackPrice, setTonerBlackPrice] = useState(550);
  const [tonerColorPrice, setTonerColorPrice] = useState(550);
  const [tonerCoverage, setTonerCoverage] = useState(38000);
  const [restTonerPrice, setRestTonerPrice] = useState(281);
  const [restTonerCountPerSet, setRestTonerCountPerSet] = useState(3);

  function handleFiles(e) {
    const list = Array.from(e.target.files);
    setFiles(list);
    parseFiles(list);
  }

  async function parseFiles(list) {
    const parsed = [];
    for (const file of list) {
      try {
        const text = await file.text();
        const parser = new DOMParser();
        const xml = parser.parseFromString(text, "application/xml");
        const dateNode = xml.querySelector("Date");
        const totalCounterNode = xml.querySelector("TotalCounter");
        const chargeCounters = Array.from(xml.querySelectorAll("ChargeCounter > Counter"));
        const totals = { colorPrint: 0, colorCopy: 0, blackPrint: 0, blackCopy: 0 };
        chargeCounters.forEach((c) => {
          const mode = c.getAttribute("Mode");
          const color = c.getAttribute("Color");
          const type = c.getAttribute("Type");
          const large = parseInt((c.querySelector("Large")?.textContent || "0").trim(), 10);
          const small = parseInt((c.querySelector("Small")?.textContent || "0").trim(), 10);
          const total = (c.querySelector("Total")?.textContent) ? parseInt(c.querySelector("Total").textContent,10) : (large + small);
          if (mode === "PRINT" && color === "FULL" && type === "PRINT") totals.colorPrint += total;
          if (mode === "PRINT" && color === "FULL" && type === "COPY") totals.colorCopy += total;
          if (mode === "PRINT" && color === "BLACK" && type === "PRINT") totals.blackPrint += total;
          if (mode === "PRINT" && color === "BLACK" && type === "COPY") totals.blackCopy += total;
        });
        parsed.push({
          name: file.name,
          date: dateNode ? dateNode.textContent.trim() : "",
          totalCounter: totalCounterNode ? parseInt(totalCounterNode.textContent.trim(), 10) : null,
          totals
        });
      } catch (err) {
        console.error("error parsing", file.name, err);
      }
    }
    parsed.sort((a,b) => new Date(a.date) - new Date(b.date));
    setRecords(parsed);
  }

  function computeSummary() {
    if (records.length < 2) return null;
    const start = records[0];
    const end = records[records.length - 1];
    const startDate = new Date(start.date);
    const endDate = new Date(end.date);
    const days = Math.max(1, Math.round((endDate - startDate) / (1000*60*60*24)) || 1);
    const pageDiff = (end.totalCounter ?? 0) - (start.totalCounter ?? 0);
    const daily = pageDiff / days;
    const annual = daily * 365;
    const deltaColorPrint = (end.totals.colorPrint || 0) - (start.totals.colorPrint || 0);
    const deltaBlackPrint = (end.totals.blackPrint || 0) - (start.totals.blackPrint || 0);
    const deltaColorCopy = (end.totals.colorCopy || 0) - (start.totals.colorCopy || 0);
    const deltaBlackCopy = (end.totals.blackCopy || 0) - (start.totals.blackCopy || 0);
    const colorPages = Math.max(0, deltaColorPrint + deltaColorCopy);
    const blackPages = Math.max(0, deltaBlackPrint + deltaBlackCopy);
    const measuredTotal = colorPages + blackPages;
    let colorAnnual = Math.round(annual * 0.82);
    let blackAnnual = Math.round(annual * 0.18);
    if (measuredTotal > 0 && Math.abs(measuredTotal - pageDiff) / Math.max(1,pageDiff) < 0.25) {
      const colorRatio = colorPages / measuredTotal;
      colorAnnual = Math.round(annual * colorRatio);
      blackAnnual = Math.round(annual * (1 - colorRatio));
    }
    const blackTonerPerPage = tonerBlackPrice / tonerCoverage;
    const colorTonerPerPage = (tonerColorPrice * 4) / tonerCoverage;
    const restTonerPerPage = (restTonerPrice * restTonerCountPerSet) / tonerCoverage;
    const tonerCostsPerPageBlack = blackTonerPerPage + restTonerPerPage;
    const tonerCostsPerPageColor = colorTonerPerPage + restTonerPerPage;
    const fixedPerPage = fixedCostPerYear / Math.max(1, Math.round(annual));
    const totalPerPageBlack = tonerCostsPerPageBlack + fixedPerPage;
    const totalPerPageColor = tonerCostsPerPageColor + fixedPerPage;
    const totalAnnualToner = Math.round((tonerCostsPerPageBlack * blackAnnual) + (tonerCostsPerPageColor * colorAnnual));
    const totalAnnual = Math.round(totalAnnualToner + fixedCostPerYear);
    return {
      startDate, endDate, days, pageDiff, daily, annual,
      colorAnnual, blackAnnual,
      tonerCostsPerPageBlack, tonerCostsPerPageColor, restTonerPerPage, fixedPerPage,
      totalPerPageBlack, totalPerPageColor, totalAnnualToner, totalAnnual
    };
  }

  function downloadPDF(summary) {
    import("jspdf").then(({ jsPDF }) => {
      const doc = new jsPDF();
      doc.setFontSize(14);
      doc.text("Utskriftskostnadsrapport", 14, 20);
      doc.setFontSize(10);
      doc.text(`Period: ${summary.startDate.toISOString().slice(0,10)} - ${summary.endDate.toISOString().slice(0,10)}`, 14, 30);
      doc.text(`Beräknad årsförbrukning: ${Math.round(summary.annual)} sidor`, 14, 36);
      doc.text(`Totalt per år (inkl. fasta kostnader): ${summary.totalAnnual} kr`, 14, 42);
      doc.text("Kostnad per sida:", 14, 54);
      doc.text(`Svartvitt: ${summary.totalPerPageBlack.toFixed(4)} kr/sida`, 20, 60);
      doc.text(`Färg: ${summary.totalPerPageColor.toFixed(4)} kr/sida`, 20, 66);
      doc.save("Utskriftskostnadsrapport.pdf");
    });
  }

  const summary = computeSummary();

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Utskriftskostnads-appen</h1>
      <p className="mb-4 text-sm text-gray-600">Ladda upp två (eller fler) COUNTER XML-filer — appen räknar ut förbrukning, årsgenerering och kostnad per utskrift. Du kan justera priser och fasta kostnader.</p>

      <label className="block mb-2 font-medium">Välj filer (XML)</label>
      <input type="file" accept=".xml" multiple onChange={handleFiles} className="mb-4" />

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <label className="block text-sm">Årlig prognos (sidor)</label>
          <input type="number" value={annualPages} onChange={(e)=>setAnnualPages(parseInt(e.target.value||"0"))} className="w-full border rounded p-2" />
        </div>
        <div>
          <label className="block text-sm">Fasta kostnader per år (kr)</label>
          <input type="number" value={fixedCostPerYear} onChange={(e)=>setFixedCostPerYear(parseInt(e.target.value||"0"))} className="w-full border rounded p-2" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div>
          <label className="block text-sm">Svart tonerpris (kr)</label>
          <input type="number" value={tonerBlackPrice} onChange={(e)=>setTonerBlackPrice(parseFloat(e.target.value||"0"))} className="w-full border rounded p-2" />
        </div>
        <div>
          <label className="block text-sm">Färgtonerpris per kasset (kr)</label>
          <input type="number" value={tonerColorPrice} onChange={(e)=>setTonerColorPrice(parseFloat(e.target.value||"0"))} className="w-full border rounded p-2" />
        </div>
        <div>
          <label className="block text-sm">Täckning (sidor per kasset)</label>
          <input type="number" value={tonerCoverage} onChange={(e)=>setTonerCoverage(parseInt(e.target.value||"0"))} className="w-full border rounded p-2" />
        </div>
      </div>

      <div className="mb-6">
        <label className="block text-sm">Resttonerbehållare (kr)</label>
        <input type="number" value={restTonerPrice} onChange={(e)=>setRestTonerPrice(parseFloat(e.target.value||"0"))} className="w-full border rounded p-2 mb-2" />
        <label className="block text-sm">Antal resttonerbehållare per uppsättning</label>
        <input type="number" value={restTonerCountPerSet} onChange={(e)=>setRestTonerCountPerSet(parseInt(e.target.value||"0"))} className="w-full border rounded p-2" />
      </div>

      <div className="mb-6">
        <h2 className="font-semibold">Filer</h2>
        <ul className="list-disc pl-6">
          {records.map((r,i)=> (
            <li key={i}>{r.name} — Date: {r.date} — TotalCounter: {r.totalCounter}</li>
          ))}
        </ul>
      </div>

      {summary ? (
        <div className="bg-white p-4 rounded shadow">
          <h3 className="font-semibold mb-2">Sammanfattning</h3>
          <p>Period: {summary.startDate.toISOString().slice(0,10)} → {summary.endDate.toISOString().slice(0,10)} ({summary.days} dagar)</p>
          <p>Förbrukning i perioden: <b>{summary.pageDiff}</b> sidor</p>
          <p>Beräknad årsförbrukning: <b>{Math.round(summary.annual)}</b> sidor</p>

          <div className="mt-3 grid grid-cols-2 gap-4">
            <div>
              <h4 className="font-medium">Kostnad per sida (rörlig)</h4>
              <p>Svartvitt: {summary.tonerCostsPerPageBlack.toFixed(4)} kr/sida</p>
              <p>Färg: {summary.tonerCostsPerPageColor.toFixed(4)} kr/sida</p>
            </div>
            <div>
              <h4 className="font-medium">Med fasta kostnader</h4>
              <p>Fasta per sida: {summary.fixedPerPage.toFixed(4)} kr</p>
              <p>Svartvitt totalt: {summary.totalPerPageBlack.toFixed(4)} kr/sida</p>
              <p>Färg totalt: {summary.totalPerPageColor.toFixed(4)} kr/sida</p>
            </div>
          </div>

          <div className="mt-4">
            <h4 className="font-medium">Årskostnad</h4>
            <p>Toner & resttoner: {summary.totalAnnualToner} kr</p>
            <p>Fasta kostnader: {fixedCostPerYear} kr</p>
            <p className="font-semibold">Totalt per år: {summary.totalAnnual} kr</p>
          </div>

          <div className="mt-4 flex gap-2">
            <button onClick={()=>downloadPDF(summary)} className="px-4 py-2 bg-blue-600 text-white rounded">Ladda ner PDF</button>
            <button onClick={()=>{navigator.clipboard?.writeText(JSON.stringify(summary, null, 2))}} className="px-4 py-2 border rounded">Kopiera JSON</button>
          </div>
        </div>
      ) : (
        <div className="p-4 bg-yellow-50 rounded">Ladda upp minst två filer (start + slut) för att beräkna förbrukning.</div>
      )}

      <footer className="mt-8 text-sm text-gray-500">Appen kör allt i din webbläsare — inga filer lämnar din dator.</footer>
    </div>
  );
}