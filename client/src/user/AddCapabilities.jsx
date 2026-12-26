import React, { useState } from "react";
import { IoClose } from "react-icons/io5";
import Swal from "sweetalert2";

const AddCapabilities = ({ isOpen, OnClose, onAdd }) => {
  const [capability, setCapability] = useState("");
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleClose = () => {
    setCapability("");
    setError("");
    OnClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const value = capability.trim();
    if (!value) {
      setError("Enter a capability before adding it.");
      return;
    }

    onAdd(value);
    handleClose();
    Swal.fire({
      icon: "success",
      title: "Capability added",
      showConfirmButton: false,
      timer: 700,
    });
  };

  return (
    <dialog
      open
      className="modal modal-open modal-bottom sm:modal-middle z-100"
      aria-labelledby="capability-title"
      onKeyDown={(e) => e.key === "Escape" && handleClose()}
    >
      <div className="modal-box max-w-md p-6">
        <button
          type="button"
          className="btn btn-sm btn-circle btn-ghost absolute right-3 top-3"
          onClick={handleClose}
          aria-label="Close"
        >
          <IoClose size={20} />
        </button>

        <h2 id="capability-title" className="text-xl font-semibold pr-8">
          Add a capability
        </h2>
        <p className="mt-1 text-sm opacity-70">
          Name something you can do or are willing to do.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="capability" className="block mt-5 mb-2 text-sm font-medium">
            Capability
          </label>
          <input
            id="capability"
            type="text"
            autoFocus
            maxLength={80}
            placeholder="e.g. Can work night shifts"
            className={`input input-bordered w-full ${error ? "input-error" : ""}`}
            value={capability}
            onChange={(e) => {
              setCapability(e.target.value);
              setError("");
            }}
            aria-invalid={Boolean(error)}
            aria-describedby="capability-help"
          />
          <div id="capability-help" className="flex justify-between mt-1 text-xs min-h-4">
            <span className="text-error" role="alert">{error}</span>
            <span className="opacity-60">{capability.length}/80</span>
          </div>

          <div className="modal-action">
            <button type="button" className="btn btn-ghost" onClick={handleClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Add capability
            </button>
          </div>
        </form>
      </div>
      <div className="modal-backdrop bg-black/40" onClick={handleClose} />
    </dialog>
  );
};

export default AddCapabilities;