import { X } from "lucide-react";
import React from "react";

export default function AddressFormDialog({
  resetForm,
  handlesubmit,
  form,
  setform,
  editingId,
}: any) {
  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-50" onClick={resetForm} />

      <div className="fixed inset-0 z-50 flex-center p-4">
        <form
          onSubmit={handlesubmit}
          className="bg-white rounded-2xl p-6 w-full max-w-lg animate-fade-in "
        >
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold text-app-green">{editingId ? "Edit Address" : "Add New Address"}</h2>
            <button type="button" onClick={resetForm} className="p-2 hover:bg-app-cream rounded-lg">
              <X className="w-6 h-6"  />
            </button>
          </div>

          <div className=" space-y-4">
                <div className="space-y-2">
                    <label className="block text-sm font-medium text-app-green mb-1.5">
                        Label
                    </label>
                    <input type="text" placeholder="Home, Work, ect." required value={form.label} onChange={(e) => setform({...form, label: e.target.value})} className="w-full px-4 py-2.5 text-sm rounded-xl border border-app-border focus:border-app-green outline-none" />
                </div>

                <div className="space-y-2">
                    <label className="block text-sm font-medium text-app-green mb-1.5">
                        Street Address
                    </label>
                    <input type="text" placeholder="Street Address" required value={form.address} onChange={(e) => setform({...form, address: e.target.value})} className="w-full px-4 py-2.5 text-sm rounded-xl border border-app-border focus:border-app-green outline-none" />
                </div>
          </div>

          <button>

          </button>
        </form>
      </div>
    </>
  );
}
