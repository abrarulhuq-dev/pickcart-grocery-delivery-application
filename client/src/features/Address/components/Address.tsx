import { useEffect, useState } from "react";
import type { Address } from "../../../types";
import { dummyAddressData } from "../../../assets/assets";
import {
  CheckIcon,
  MapPinIcon,
  Pencil,
  PlusIcon,
  TrashIcon,
} from "lucide-react";
import AddressFormDialog from "./AddressFormDialog";

export default function Address() {
  const [address, setAddress] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editAddressId, setEditAddressId] = useState<string | null>(null);

  const [form, setForm] = useState({
    label: "",
    address: "",
    city: "",
    state: "",
    zip: "",
    isDefault: false,
  });

  const resetFrom = () => {
    setForm({
      label: "",
      address: "",
      city: "",
      state: "",
      zip: "",
      isDefault: false,
    });
    setShowForm(false);
    setEditAddressId(null);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
  };

  const onEditHandler = (add: Address) => {
    setForm({
      label: add.label,
      address: add.address,
      city: add.city,
      state: add.state,
      zip: add.zip,
      isDefault: add.isDefault,
    });
    setShowForm(true);
    setEditAddressId(add._id);
  };

  const handleDelete = (id: string) => {
    console.log(id);
  };

  useEffect(() => {
    // Fetch address data from the server
    setAddress(dummyAddressData);
    setTimeout(() => {
      setLoading(false);
    }, 1000);
  }, []);

  return (
    <div className="max-w-7xl mx-auto layout-x py-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-semibold text-app-green"> My Address</h1>
        <button
          onClick={() => {
            resetFrom();
            setShowForm(true);
          }}
          className="px-4 py-2 bg-app-primary text-white text-sm font-semibold rounded-xl hover:bg-app-primary/80 transition-colors flex items-center gap-2"
        >
          <PlusIcon className="size-6" />
          Add Address
        </button>
      </div>

      {loading ? (
        <p>Loading...</p>
      ) : address.length === 0 ? (
        <div className="text-center py-16">
          <MapPinIcon className="size-16 text-app-border mx-auto mb-4" />
          <p>No address save</p>
          <p className="text-sm text-app-text-light">
            Add your address to get started
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {address.map((add) => (
            <div
              key={add._id}
              className="max-w-3xl bg-white rounded-2xl p-6 flex items-start justify-between"
            >
              <div className="flex gap-4">
                <div className="size-10 rounded-xl bg-app-cream flex-center shrink-0">
                  <MapPinIcon className="size-5 text-app-border" />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-sm font-semibold text-app-green">
                      {add.label}
                    </p>
                    {add.isDefault && (
                      <span className="flex-center gap-1 px-2.5 py-0.5 text-[10px] font-medium bg-app-green text-white rounded-full">
                        <CheckIcon className="size-2.5" />
                        Default
                      </span>
                    )}
                  </div>
                  <p>
                    {add.address}, {add.city}, {add.state}, {add.zip}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => onEditHandler(add)}
                  className="p-2 text-app-text-light hover:text-app-green hover:bg-app-cream rounded-lg transition-colors"
                >
                  <Pencil className="size-5 " />
                </button>

                <button
                  onClick={() => handleDelete(add._id)}
                  className="p-2 text-app-text-light hover:text-app-error hover:bg-app-cream rounded-lg transition-colors"
                >
                  <TrashIcon className="size-5 " />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <AddressFormDialog
          resetForm={resetFrom}
          handlesubmit={handleSubmit}
          form={form}
          setform={setForm}
          editingId={editAddressId}
        />
      )}
    </div>
  );
}
