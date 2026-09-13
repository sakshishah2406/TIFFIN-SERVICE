import { useEffect, useState } from "react";
import api from "../api/axiosInstance";
import MealPlannerPage from "./MealPlannerPage";

export default function MealPlannerRoute() {
  const [providerId, setProviderId] = useState("");

  useEffect(() => {
    api.get("/auth/me").then((res) => {
      setProviderId(res.data.provider?.id || "");
    });
  }, []);

  if (!providerId) {
    return <div className="p-6 text-gray-500 font-medium">Loading Kitchen Prep Engine...</div>;
  }

  return <MealPlannerPage providerId={providerId} />;
}
