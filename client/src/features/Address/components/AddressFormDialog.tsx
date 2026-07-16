import { Check, X } from "lucide-react";
import React from "react";

type Props = {
    resetForm: () => void;
    handlesubmit: (e: React.FormEvent<HTMLFormElement>) => void;
    form: any;
    setform: any;
    editingId: any;
};

export default function AddressFormDialog({
  resetForm,
  handlesubmit,
  form,
  setform,
  editingId,
}: Props) {
  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-50" onClick={resetForm} />

      <div className="fixed inset-0 z-50 flex-center p-4">
        <form
          onSubmit={handlesubmit}
          className="bg-white rounded-2xl p-6 w-full max-w-lg animate-fade-in "
        >
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold text-app-green">
              {editingId ? "Edit Address" : "Add New Address"}
            </h2>
            <button
              type="button"
              onClick={resetForm}
              className="p-2 hover:bg-app-cream rounded-lg"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className=" space-y-4">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-app-green mb-1.5">
                Label
              </label>
              <input
                type="text"
                placeholder="Home, Work, ect."
                required
                value={form.label}
                onChange={(e) => setform({ ...form, label: e.target.value })}
                className="w-full px-4 py-2.5 text-sm rounded-xl border border-app-border focus:border-app-green outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-app-green mb-1.5">
                Street Address
              </label>
              <input
                type="text"
                placeholder="Street Address"
                required
                value={form.address}
                onChange={(e) => setform({ ...form, address: e.target.value })}
                className="w-full px-4 py-2.5 text-sm rounded-xl border border-app-border focus:border-app-green outline-none"
              />
            </div>

            <div className="flex flex-col md:flex-row items-center gap-3 ">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-app-green mb-1.5">
                  City
                </label>
                <input
                  type="text"
                  placeholder="City"
                  required
                  value={form.city}
                  onChange={(e) => setform({ ...form, city: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-app-border focus:border-app-green outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium text-app-green mb-1.5">
                  State
                </label>
                <input
                  type="text"
                  placeholder="State"
                  required
                  value={form.state}
                  onChange={(e) => setform({ ...form, state: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-app-border focus:border-app-green outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-3 ">
              <div className="space-y-2">
                <label className="block text-sm font-medium text-app-green mb-1.5">
                  Zip
                </label>
                <input
                  type="text"
                  placeholder="Zip"
                  required
                  value={form.zip}
                  onChange={(e) => setform({ ...form, zip: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-app-border focus:border-app-green outline-none"
                />
              </div>

              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isDefault}
                    onChange={(e) =>
                      setform({ ...form, isDefault: e.target.checked })
                    }
                    className=" hidden"
                  />
                  <span className={`w-6 h-6 bg-app-border rounded-full flex-center transition-all ${form.isDefault ? "bg-app-primary" : ""}`}>
                    {form.isDefault && (
                        <Check className="w-4 h-4 text-white" />
                    )}
                  </span>
                  <span className="text-sm text-app-text">Set as Default</span>
                </label>
              </div>
            </div>
          </div>

          <button type="submit" className="btn-primary mt-5 w-full py-3 bg-app-primary text-white font-semibold rounded-xl hover:bg-app-primary/80 transition-colors">
                    {editingId ? "Update Address" : "Add Address"}
          </button>
        </form>
      </div>
    </>
  );
}
