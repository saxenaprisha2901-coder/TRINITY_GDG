import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import InterviewSetup from "../components/InterviewSetup";
import { useAuth } from "../context/AuthContext";
import { getInterviewConfiguration, startInterview } from "../services/interviewService";
import "../styles/shared.css";

function persistUser(userObj) {
  try {
    localStorage.setItem("trinity_user", JSON.stringify(userObj));
  } catch {
    // ignore storage errors
  }
}

export default function InterviewSetupPage() {
  const navigate = useNavigate();
  const { user, setUser } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [configOptions, setConfigOptions] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadConfig() {
      try {
        const data = await getInterviewConfiguration();
        if (!cancelled) {
          setConfigOptions(data);
        }
      } catch {
        if (!cancelled) {
          setConfigOptions(null);
        }
      }
    }

    loadConfig();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleStart = async (config) => {
    setSubmitting(true);
    setError(null);

    try {
      const payload = { ...config };
      if (
        user?.id &&
        user?.name &&
        config.candidateName?.trim().toLowerCase() === user.name.trim().toLowerCase()
      ) {
        payload.candidate_id = user.id;
      }

      const result = await startInterview(payload);
      const interviewId = result?.id ?? result?.interviewId ?? result?.session_id;

      if (!interviewId || interviewId === "new") {
        throw new Error("Interview could not be started. No valid interview ID was returned.");
      }

      const cand = result?.candidate;
      if (cand?.candidate_id && (cand.display_name || cand.name)) {
        const userObj = {
          id: cand.candidate_id,
          name: cand.display_name || cand.name,
          candidate_type: cand.candidate_type || "new",
          jobRole: result.role || result.jobRole || config.jobRole || "AI Engineer",
        };
        if (!user || user.id !== userObj.id) {
          setUser(userObj);
          persistUser(userObj);
        }
      }

      navigate(`/interview/${interviewId}`);
    } catch (err) {
      setError(
        err.message ||
          "Unable to start interview. Please check that the backend server is running."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {error && (
        <div
          className="form-error-banner"
          style={{
            position: "fixed",
            top: "90px",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 100,
          }}
        >
          {error}
        </div>
      )}

      <InterviewSetup
        onBack={() => navigate(user ? "/dashboard" : "/")}
        onStart={handleStart}
        isSubmitting={submitting}
        configOptions={configOptions}
      />
    </>
  );
}