import React, { useState } from "react";
import {
  FileText,
  MapPin,
  X,
  UserCheck,
  CheckCircle,
  Phone,
  AlertTriangle
} from "lucide-react";

/**
 * Real-time popup modal shown on the Government Officer console when a citizen submits a new complaint.
 */
export function ComplaintAlertModal({
  complaint,
  workers = [],
  onClose,
  onAssignWorker,
  onResolve,
  onViewComplaints
}) {
  const [selectedWorker, setSelectedWorker] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!complaint) return null;

  const handleDispatch = async () => {
    if (!selectedWorker || !onAssignWorker) return;
    setSubmitting(true);
    try {
      await onAssignWorker(complaint.complaintId, selectedWorker);
      setSelectedWorker("");
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveClick = async () => {
    if (!onResolve) return;
    setSubmitting(true);
    try {
      await onResolve(complaint.complaintId);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg ent-card p-6 border-blue-200 shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="ent-badge ent-badge-danger text-[10px] font-semibold uppercase tracking-wider">
                  New Citizen Complaint
                </span>
                <span className="text-xs font-mono font-medium text-slate-500">
                  {complaint.complaintId}
                </span>
                {complaint.urgency && (
                  <span className="ent-badge ent-badge-amber text-[10px] uppercase">
                    {complaint.urgency}
                  </span>
                )}
              </div>
              <h3 className="mt-0.5 text-base font-bold text-slate-900">
                {complaint.category || "Drainage Grievance"}
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
            title="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Complaint Body */}
        <div className="my-4 space-y-3 text-xs">
          <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="flex items-start gap-2">
              <MapPin className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Reported Location
                </span>
                <p className="text-sm font-semibold text-slate-900">{complaint.location}</p>
                <p className="text-xs font-mono text-blue-600 mt-0.5">
                  Drain: {complaint.drainId || "DRAIN-001"}
                </p>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-lg border border-blue-100 bg-blue-50/40">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-800">
              Citizen Description
            </span>
            <p className="text-xs font-medium text-slate-800 mt-1 leading-relaxed">
              {complaint.description}
            </p>
            <div className="mt-2 pt-2 border-t border-blue-100 flex items-center gap-3 text-[11px] text-slate-600">
              <span>
                Filed by: <strong className="text-slate-900">{complaint.citizenName || "Citizen"}</strong>
              </span>
              {complaint.citizenPhone && (
                <span className="flex items-center gap-1">
                  <Phone className="h-3 w-3 text-slate-400" />
                  {complaint.citizenPhone}
                </span>
              )}
            </div>
          </div>

          {complaint.photoUrl && (
            <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
              <img
                src={complaint.photoUrl}
                alt="Citizen complaint evidence"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
                className="w-full h-40 object-cover"
              />
            </div>
          )}

          {/* Quick Worker Dispatch */}
          {workers.length > 0 && (
            <div className="pt-1">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Quick Dispatch Field Worker
              </label>
              <div className="flex gap-2">
                <select
                  value={selectedWorker}
                  onChange={(e) => setSelectedWorker(e.target.value)}
                  className="ent-input flex-1 text-xs py-1.5"
                >
                  <option value="">Select worker to dispatch...</option>
                  {workers.map((w) => (
                    <option key={w.workerId} value={`${w.name} (${w.workerId})`}>
                      {w.name} ({w.area} - {w.status})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedWorker || submitting}
                  onClick={handleDispatch}
                  className="ent-btn ent-btn-primary text-xs px-3 disabled:opacity-50"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Dispatch</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onViewComplaints}
            className="ent-btn ent-btn-secondary text-xs"
          >
            <AlertTriangle className="h-3.5 w-3.5 text-blue-600" />
            <span>Open Triage</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={handleResolveClick}
            className="ent-btn ent-btn-success text-xs disabled:opacity-50"
          >
            <CheckCircle className="h-3.5 w-3.5" />
            <span>Mark Resolved</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="ent-btn ent-btn-secondary text-xs"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
