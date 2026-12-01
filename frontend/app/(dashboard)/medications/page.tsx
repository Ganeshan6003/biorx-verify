"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { medicationApi } from "@/services/api";
import type { Medication } from "@/types";
import { Search, Plus } from "lucide-react";

export default function MedicationsPage() {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const fetch = (q?: string) => {
    setLoading(true);
    medicationApi.list({ search: q }).then((r) => setMedications(r.data)).catch(() => {}).finally(() => setLoading(false));
  };

  useEffect(() => { fetch(); }, []);

  return (
    <DashboardShell title="Medication Inventory">
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <form className="flex gap-2 flex-1 max-w-md" onSubmit={(e) => { e.preventDefault(); fetch(search); }}>
            <Input placeholder="Search generic name, brand or code…" value={search} onChange={(e) => setSearch(e.target.value)} leftIcon={<Search className="h-4 w-4" />} />
            <Button type="submit" variant="outline">Search</Button>
          </form>
          <Link href="/dashboard/medications/new">
            <Button><Plus className="h-4 w-4" />Add Medication</Button>
          </Link>
        </div>
        <Card className="p-0 overflow-hidden">
          {loading ? (
            <div className="flex justify-center py-12"><div className="animate-spin h-6 w-6 rounded-full border-4 border-blue-600 border-t-transparent" /></div>
          ) : medications.length === 0 ? (
            <p className="text-center py-12 text-gray-400">No medications found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    {["Code", "Generic Name", "Brand", "Form", "Strength", "Stock", "Barcode", "Status"].map((h) => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {medications.map((m) => (
                    <tr key={m.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-mono text-xs text-blue-700">{m.medicine_code}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{m.generic_name}</td>
                      <td className="px-4 py-3 text-gray-600">{m.brand_name ?? "—"}</td>
                      <td className="px-4 py-3 capitalize">{m.dosage_form}</td>
                      <td className="px-4 py-3">{m.strength}</td>
                      <td className="px-4 py-3">
                        <span className={m.stock_quantity <= m.reorder_level ? "text-red-600 font-semibold" : ""}>
                          {m.stock_quantity}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-gray-500">{m.barcode ?? "—"}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 flex-wrap">
                          <Badge variant={m.is_active ? "success" : "neutral"}>{m.is_active ? "Active" : "Inactive"}</Badge>
                          {m.is_recalled && <Badge variant="danger">Recalled</Badge>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
}
