"use client";

import { useActionState, useId } from "react";
import { importOrdersAction, type ImportResult } from "./actions";

/** [karpanel] Sipariş dosyası yükleme formu + sonuç raporu + CSV şablon indirme. */

const INITIAL: ImportResult = { error: null, inserted: 0, skipped: [], done: false };

const TEMPLATE_ROWS = [
  ["Tarih", "Sipariş No", "Kanal", "Müşteri", "Telefon", "Şehir", "Ürün", "Adet", "Birim Fiyat", "Kargo", "Komisyon", "Kapıda Ödeme", "Durum"],
  ["2026-11-30", "1001", "Shopify", "Ayşe Yılmaz", "05321112233", "İstanbul", "ÜRÜN-SKU-YA-DA-ADI", "1", "499", "70", "25", "E", "Hazırlanıyor"],
  ["2026-11-30", "1001", "", "", "", "", "İKİNCİ-ÜRÜN (aynı sipariş no = aynı sipariş)", "2", "199", "", "", "", ""],
];

function downloadTemplate() {
  const csv = "﻿" + TEMPLATE_ROWS.map((row) => row.map((cell) => `"${cell}"`).join(";")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "siparis-sablonu.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

export function OrderImportForm() {
  const [state, formAction, pending] = useActionState(importOrdersAction, INITIAL);
  const id = useId();
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <form action={formAction} style={{ display: "grid", gap: 12 }}>
        <div className="kp-formgrid" style={{ gridTemplateColumns: "minmax(220px, 1fr) max-content", alignItems: "end" }}>
          <label className="kp-f" htmlFor={`${id}-file`}>Sipariş dosyası (.xlsx ya da .csv, en çok 500 satır)
            <input id={`${id}-file`} name="file" type="file" accept=".xlsx,.xls,.csv" required style={{ padding: 8 }} />
          </label>
          <button className="kp-btn kp-pri" type="submit" disabled={pending}>{pending ? "Yükleniyor…" : "Yükle ve aktar"}</button>
        </div>
      </form>
      <div>
        <button type="button" className="kp-btn kp-sm" onClick={downloadTemplate}>Örnek şablonu indir (.csv)</button>
      </div>

      {state.error ? <p style={{ margin: 0, color: "#d93d52", fontSize: 14 }}>{state.error}</p> : null}
      {state.done && !state.error ? (
        <div className="kp-note" style={{ background: state.inserted > 0 ? "#dff3e8" : "#fff1c7", color: "#1d2433" }}>
          <b>{state.inserted} sipariş aktarıldı.</b>
          {state.skipped.length > 0 ? (
            <>
              {" "}{state.skipped.length} satır atlandı:
              <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
                {state.skipped.map((skip, index) => (
                  <li key={index}>Satır {skip.row}: {skip.reason}</li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
