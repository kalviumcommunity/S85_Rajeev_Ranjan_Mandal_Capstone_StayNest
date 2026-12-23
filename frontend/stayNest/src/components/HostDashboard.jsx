import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const formatRevenue = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
});

const HostDashboard = () => {
  const [dashboard, setDashboard] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [refreshCount, setRefreshCount] = useState(0);
  const properties = dashboard?.properties ?? [];
  const stats = dashboard?.stats;

  useEffect(() => {
    const controller = new AbortController();
    const fetchDashboard = async () => {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/properties/my-properties`,
          {
            signal: controller.signal,
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          },
        );

        const result = await response.json();

        if (!response.ok || !result.success || !result.stats) {
          throw new Error(result.message || "Failed to load host dashboard");
        }
        if (!controller.signal.aborted) setDashboard(result);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Error loading host dashboard:", error);
        setLoadError("Could not load your host dashboard. Please try again.");
      }
    };

    fetchDashboard();
    return () => controller.abort();
  }, [refreshCount]);

  const refreshDashboard = () => {
    setDashboard(null);
    setLoadError(null);
    setRefreshCount((count) => count + 1);
  };

  const deleteProperty = async (propertyId) => {
    if (window.confirm("Are you sure you want to delete this property?")) {
      try {
        const response = await fetch(
          `${import.meta.env.VITE_API_URL}/properties/${propertyId}`,
          {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          },
        );

        const result = await response.json();

        if (result.success) {
          refreshDashboard();
          alert("Property deleted successfully!");
        } else {
          throw new Error(result.message || "Failed to delete property");
        }
      } catch (error) {
        console.error("Error deleting property:", error);
        alert("Error deleting property. Please try again.");
      }
    }
  };

  const getPropertyLocationText = (location) => {
    if (!location) return "Location not provided";
    if (typeof location === "string") return location;

    const parts = [
      location.address,
      location.city,
      location.state,
      location.country,
    ].filter((part) => typeof part === "string" && part.trim().length > 0);

    return parts.length > 0 ? parts.join(", ") : "Location not provided";
  };

  const getPropertyImageSrc = (property) => {
    const firstImage = property?.images?.[0];
    const src = typeof firstImage === "string" ? firstImage : firstImage?.url;

    return src && src.trim().length > 0
      ? src
      : "https://via.placeholder.com/100x80";
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <div className="relative overflow-hidden bg-primary-900">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-4xl lg:text-5xl font-semibold text-white">
                Host dashboard
              </h1>
              <p className="mt-3 text-lg text-white/90">
                Manage your properties and track your performance
              </p>
            </div>
            <Link
              to="/host/add-property"
              className="inline-flex items-center px-6 py-3 bg-white/20 border border-white/30 text-white rounded-2xl font-semibold hover:bg-white/30 transform transition-colors duration-300 shadow-md"
            >
              <svg
                className="w-5 h-5 mr-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                />
              </svg>
              Add New Property
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          <div
            className="card-modern p-6"
          >
            <div className="flex items-center">
              <div>
                <p className="text-sm font-semibold text-gray-500">
                  Total Properties
                </p>
                <p className="text-3xl font-semibold text-gray-900 mt-1">
                  {dashboard?.count ?? "—"}
                </p>
              </div>
            </div>
          </div>

          <div
            className="card-modern p-6"
          >
            <div className="flex items-center">
              <div>
                <p className="text-sm font-semibold text-gray-500">
                  Completed Bookings
                </p>
                <p className="text-3xl font-semibold text-gray-900 mt-1">
                  {stats?.totalBookings ?? "—"}
                </p>
              </div>
            </div>
          </div>

          <div
            className="card-modern p-6"
          >
            <div className="flex items-center">
              <div>
                <p className="text-sm font-semibold text-gray-500">
                  Total Revenue
                </p>
                <p className="text-3xl font-semibold text-gray-900 mt-1">
                  {stats ? formatRevenue.format(stats.totalRevenue) : "—"}
                </p>
              </div>
            </div>
          </div>

          <div
            className="card-modern p-6"
          >
            <div className="flex items-center">
              <div>
                <p className="text-sm font-semibold text-gray-500">
                  Average Rating
                </p>
                <p className="text-3xl font-semibold text-gray-900 mt-1">
                  {stats ? (stats.averageRating?.toFixed(1) ?? "No reviews yet") : "—"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Properties List */}
        <div
          className="card-modern"
        >
          <div className="px-8 py-6 border-b border-gray-200/50">
            <h2 className="text-2xl font-semibold text-gray-900">
              Your Properties
            </h2>
          </div>

          {loadError ? (
            <div className="p-6">
              <p role="alert">{loadError}</p>
              <button
                type="button"
                onClick={refreshDashboard}
                className="mt-2 font-semibold text-primary-700"
              >
                Retry
              </button>
            </div>
          ) : !dashboard ? (
            <p role="status" className="p-6 text-gray-500">Loading your dashboard…</p>
          ) : properties.length === 0 ? (
            <div className="text-center py-12">
              <svg
                className="mx-auto h-12 w-12 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                />
              </svg>
              <h3 className="mt-2 text-sm font-medium text-gray-900">
                No properties yet
              </h3>
              <p className="mt-1 text-sm text-gray-500">
                Get started by adding your first property.
              </p>
              <div className="mt-6">
                <Link
                  to="/host/add-property"
                  className="inline-flex items-center px-6 py-3 text-white rounded-2xl font-semibold transform transition-colors duration-300 shadow-sm bg-primary-700 hover:bg-primary-800"
                >
                  <svg
                    className="w-5 h-5 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                    />
                  </svg>
                  Add Your First Property
                </Link>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {properties.map((property) => (
                <div key={property._id || property.id} className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <img
                        src={getPropertyImageSrc(property)}
                        alt={property.title}
                        className="w-20 h-16 object-cover rounded-lg"
                      />
                      <div>
                        <h3 className="text-lg font-medium text-gray-900">
                          {property.title}
                        </h3>
                        <p className="text-sm text-gray-600">
                          {getPropertyLocationText(property.location)}
                        </p>
                        <div className="flex items-center mt-1">
                          <span className="text-sm text-gray-500">
                            ₹{property.price}/night
                          </span>
                          <span className="mx-2 text-gray-300">•</span>
                          <span className="text-sm text-gray-500">
                            {property.maxGuests} guests
                          </span>
                          <span className="mx-2 text-gray-300">•</span>
                          <span className="text-sm text-gray-500">
                            {property.bedrooms} bed
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-gray-500">
                          {property.completedBookings} completed{" "}
                          {property.completedBookings === 1 ? "booking" : "bookings"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      <Link
                        to={`/properties/${property._id || property.id}`}
                        className="px-3 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-full hover:bg-blue-200 transition-colors"
                      >
                        View
                      </Link>

                      <Link
                        to={`/host/edit-property/${property._id || property.id}`}
                        className="px-3 py-1 bg-purple-100 text-purple-800 text-xs font-medium rounded-full hover:bg-purple-200 transition-colors"
                      >
                        Edit
                      </Link>

                      <button
                        onClick={() =>
                          deleteProperty(property._id || property.id)
                        }
                        className="px-3 py-1 bg-red-100 text-red-800 text-xs font-medium rounded-full hover:bg-red-200 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HostDashboard;
