
import { useEffect, useMemo, useState } from "react";
import { Clipboard, RefreshCcw, ExternalLink, Search } from "lucide-react";

const DEFAULT_LINK = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRTD5myRZpckG-JW5TmkGgvAoyH38rEWIi-g0ha7iQfyDHUDxBAdVp3N9_YUAeKLFE7ErQNuHnopAi0/pub?output=csv";

export default function App() {
  const [sheetLink, setSheetLink] = useState(() => localStorage.getItem("pv4_sheet") || DEFAULT_LINK);
  const [tabs, setTabs] = useState([]); // [{gid, name, csvUrl}]
  const [activeGid, setActiveGid] = useState(() => localStorage.getItem("pv4_gid") || "");
  const [rows, setRows] = useState([]); // parsed rows for active tab
  const [category, setCategory] = useState(() => localStorage.getItem("pv4_cat") || "");
  const [q, setQ] = useState("");

  const activeTab = useMemo(() => tabs.find(t => String(t.gid) === String(activeGid)), [tabs, activeGid]);

  useEffect(() => localStorage.setItem("pv4_sheet", sheetLink), [sheetLink]);
  useEffect(() => localStorage.setItem("pv4_gid", String(activeGid || "")), [activeGid]);
  useEffect(() => localStorage.setItem("pv4_cat", category), [category]);

  async function loadTabs() {
    if (!sheetLink) return;
    const htmlUrl = toPubHtml(sheetLink);
    try {
      const res = await fetch(htmlUrl, { cache: "no-store" });
      const html = await res.text();
      const found = [];
      const re = /data-gid="(\d+)".*?<span[^>]*class="sheet-button-name"[^>]*>([^<]+)/g;
      let m;
      while ((m = re.exec(html)) !== null) {
        const gid = m[1];
        const name = m[2].trim();
        found.push({ gid, name, csvUrl: toCsv(sheetLink, gid) });
      }
      // fallback hvis ingen matches: brug kun base csv
      if (found.length === 0) {
        found.push({ gid: "0", name: "Fane 1", csvUrl: sheetLink });
      }
      setTabs(found);
      setActiveGid(found[0].gid);
      setCategory("");
      setRows([]);
    } catch (e) {
      console.error(e);
      alert("Kunne ikke hente faner. Tjek at linket er 'Publish to the web' fra Google Sheets.");
    }
  }

  async function loadRowsForTab(gid) {
    const tab = tabs.find(t => String(t.gid) === String(gid));
    if (!tab) return;
    try {
      const res = await fetch(tab.csvUrl, { cache: "no-store" });
      const text = await res.text();
      const { data } = parseCSV(text);
      setRows(data);
      setCategory("");
      setQ("");
    } catch (e) {
      console.error(e);
      alert("Kunne ikke hente CSV for fanen.");
    }
  }

  useEffect(() => { if (activeGid) loadRowsForTab(activeGid); /* eslint-disable-next-line */ }, [activeGid]);

  const categories = useMemo(() => {
    if (!rows.length) return [];
    // detect header
    let start = 0;
    const firstA = (rows[0][0] || "").trim().toLowerCase();
    const firstB = (rows[0][1] || "").trim().toLowerCase();
    if (
      ["kategori","category","type","label","navn","title","overskrift"].includes(firstA) ||
      ["prompt","tekst","text"].includes(firstB)
    ) {
      start = 1;
    }
    const set = new Set();
    for (let i=start; i<rows.length; i++) {
      const v = (rows[i][0] || "").trim();
      if (v) set.add(v);
    }
    return Array.from(set);
  }, [rows]);

  const visiblePrompts = useMemo(() => {
    if (!rows.length) return [];
    let start = 0;
    const firstA = (rows[0][0] || "").trim().toLowerCase();
    const firstB = (rows[0][1] || "").trim().toLowerCase();
    if (
      ["kategori","category","type","label","navn","title","overskrift"].includes(firstA) ||
      ["prompt","tekst","text"].includes(firstB)
    ) {
      start = 1;
    }
    const list = [];
    for (let i=start; i<rows.length; i++) {
      const cat = (rows[i][0] || "").trim();
      const txt = (rows[i][1] || "").toString();
      if (category && cat !== category) continue;
      if (q && !txt.toLowerCase().includes(q.toLowerCase())) continue;
      if (txt.trim()) list.push(txt);
    }
    return list;
  }, [rows, category, q]);

  function copy(txt) { navigator.clipboard?.writeText(txt).catch(()=>{}); }
  function openChatGPT() { window.open("https://chat.openai.com/", "_blank"); }

  return (
    <div className="max-w-3xl mx-auto p-4">
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Prompt Vault v4</h1>
        <button onClick={openChatGPT} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-900 text-white">
          <ExternalLink className="w-4 h-4" /> Åbn ChatGPT
        </button>
      </header>

      <section className="bg-slate-50 border border-slate-200 rounded-2xl p-3 mb-3">
        <p className="text-sm text-slate-600 mb-2">Indsæt dit Google Sheets <em>Publish to the web</em>-link (CSV).</p>
        <div className="flex gap-2">
          <input value={sheetLink} onChange={e=>setSheetLink(e.target.value)} className="flex-1 rounded-xl border border-slate-300 px-3 py-2" placeholder="https://docs.google.com/.../pub?output=csv" />
          <button onClick={loadTabs} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100">
            <RefreshCcw className="w-4 h-4" /> Hent faner
          </button>
        </div>
      </section>

      {/* Tabs */}
      {tabs.length > 0 && (
        <div className="flex gap-2 flex-wrap mb-3">
          {tabs.map(t => (
            <button key={t.gid} onClick={()=>setActiveGid(t.gid)} className={"px-3 py-1.5 rounded-full border " + (String(activeGid)===String(t.gid) ? "bg-slate-900 text-white border-slate-900" : "bg-white border-slate-300")}>
              {t.name}
            </button>
          ))}
        </div>
      )}

      {/* Category + Search */}
      {tabs.length>0 && (
        <div className="flex gap-2 items-center mb-4">
          <select value={category} onChange={e=>setCategory(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 bg-white min-w-[220px]">
            <option value="">Alle kategorier</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Søg i prompts…" className="w-full pl-9 rounded-xl border border-slate-300 px-3 py-2" />
          </div>
        </div>
      )}

      {/* Prompts */}
      <ul className="space-y-3">
        {visiblePrompts.map((p, idx) => (
          <li key={idx} className="bg-white border border-slate-200 rounded-2xl p-3">
            <pre className="whitespace-pre-wrap text-[15px] leading-relaxed">{p}</pre>
            <div className="mt-2">
              <button onClick={()=>copy(p)} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-300">
                <Clipboard className="w-4 h-4" /> Kopiér
              </button>
            </div>
          </li>
        ))}
        {tabs.length>0 && visiblePrompts.length===0 && <li className="text-slate-500">Ingen prompts matcher.</li>}
      </ul>
    </div>
  );
}

// Helpers
function toPubHtml(csvUrl) {
  // turn .../pub?output=csv[&gid=] into .../pubhtml
  return csvUrl.replace(/\/pub\?[^#]+$/, "/pubhtml");
}
function toCsv(baseCsv, gid) {
  // remove existing &gid, then add our gid
  let url = baseCsv.replace(/(&gid=\d+)/, "");
  if (!/output=csv/.test(url)) {
    if (url.includes("?")) url += "&output=csv"; else url += "?output=csv";
  }
  return url + "&gid=" + gid;
}

function parseCSV(text) {
  const rows = [];
  let i = 0, field = "", row = [], inQuotes = false;
  const pushField = () => { row.push(field); field=""; };
  const pushRow = () => { rows.push(row); row = []; };
  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i+1] === '"') { field += '"'; i++; } else { inQuotes = false; }
      } else { field += ch; }
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ",") pushField();
      else if (ch === "\n") { pushField(); pushRow(); }
      else if (ch === "\r") {}
      else field += ch;
    }
    i++;
  }
  if (field.length || row.length) { pushField(); pushRow(); }
  return { data: rows };
}
