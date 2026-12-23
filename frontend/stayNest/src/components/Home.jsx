import BookingAssistant from "./BookingAssistant";
import { useState } from "react";
import { ArrowRightIcon, CalendarDaysIcon, HomeModernIcon, MapPinIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Home = () => {
  const { user, isAuthenticated, becomeHost } = useAuth();
  const navigate = useNavigate();
  const [isBecomingHost, setIsBecomingHost] = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const handleBecomeHost = async () => {
    if (!isAuthenticated) {
      // If not authenticated, redirect to register
      navigate("/register");
      return;
    }

    if (user?.role === "host") {
      // If already a host, redirect to host dashboard
      navigate("/host/dashboard");
      return;
    }

    if (user?.role === "guest") {
      // If guest, upgrade to host
      setIsBecomingHost(true);
      try {
        const result = await becomeHost();
        if (result.success) {
          // Show success toast
          setSuccessMessage(
            result.message ||
              "You can now add your first property."
          );
          setShowSuccessToast(true);

          // Hide toast and redirect after delay
          setTimeout(() => {
            setShowSuccessToast(false);
            navigate("/host/dashboard");
          }, 3000);
        } else {
          alert(result.error || "Failed to become a host. Please try again.");
        }
      } catch (error) {
        console.error("Error becoming host:", error);
        alert("Failed to become a host. Please try again.");
      } finally {
        setIsBecomingHost(false);
      }
    }
  };


  const features = [
    { title: "Browse places to stay", description: "Look through homes, apartments and other stays.", Icon: HomeModernIcon },
    { title: "Compare the details", description: "Check the location, amenities and nightly price before choosing a stay.", Icon: MapPinIcon },
    { title: "Request your dates", description: "Choose your dates and send a booking request to the host.", Icon: CalendarDaysIcon },
  ];

  return (
    <div className="bg-stone-50">
      {showSuccessToast && (
        <div className="fixed inset-x-4 top-20 z-50 flex max-w-md items-center gap-3 rounded-xl border border-emerald-200 bg-white p-4 shadow-sm sm:left-auto">
          <p role="status" className="flex-1 text-sm font-medium">{successMessage}</p>
          <button type="button" onClick={() => setShowSuccessToast(false)} className="rounded-lg p-2 text-stone-600 hover:bg-stone-100" aria-label="Dismiss notification">
            <XMarkIcon aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
      )}

      <section className="container grid items-center gap-8 py-12 lg:grid-cols-[2fr_3fr] lg:gap-12 lg:py-16">
        <div>
          <h1 className="text-balance text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl xl:text-6xl">
            Find a place to stay
          </h1>
          <p className="mt-4 max-w-md text-pretty text-lg text-stone-600">
            Browse homes and apartments, compare the details, and request the dates that work for you.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/properties" className="btn btn-primary gap-2">
              Explore stays
              <ArrowRightIcon aria-hidden="true" className="h-4 w-4" />
            </Link>
            <button type="button" onClick={handleBecomeHost} disabled={isBecomingHost} className="btn btn-outline">
              {isBecomingHost
                ? "Setting up hosting..."
                : user?.role === "host"
                  ? "Host dashboard"
                  : "Become a host"}
            </button>
          </div>
        </div>
        <img
          className="aspect-[4/3] w-full rounded-2xl bg-stone-200 object-cover sm:aspect-[3/2]"
          src="https://images.unsplash.com/photo-1566073771259-6a8506099945?ixlib=rb-1.2.1&auto=format&fit=crop&w=1350&q=80"
          alt="A palm-lined property with an outdoor pool"
          fetchPriority="high"
        />
      </section>

      <section className="border-y border-stone-200 bg-white">
        <div className="container py-12 lg:py-16">
          <h2 className="text-balance text-3xl font-semibold text-stone-900 sm:text-4xl">
            From browsing to booking
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {features.map((feature) => (
              <article key={feature.title} className="border-t border-stone-200 pt-4">
                <feature.Icon aria-hidden="true" className="h-[18px] w-[18px] text-stone-600" />
                <h3 className="mt-3 text-lg font-medium text-stone-900">{feature.title}</h3>
                <p className="mt-2 max-w-xs text-pretty text-sm leading-6 text-stone-600">{feature.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="container flex flex-col items-start justify-between gap-6 py-12 sm:flex-row sm:items-center lg:py-16">
        <div>
          <h2 className="text-balance text-3xl font-semibold text-stone-900">
            {isAuthenticated ? "Where are you headed next?" : "Ready to plan a stay?"}
          </h2>
          <p className="mt-2 text-stone-600">
            {isAuthenticated ? "Browse places for your next trip." : "Create an account to request a booking."}
          </p>
        </div>
        <Link to={isAuthenticated ? "/properties" : "/register"} className="btn btn-primary shrink-0">
          {isAuthenticated ? "Explore stays" : "Create an account"}
        </Link>
      </section>
      <BookingAssistant />
    </div>
  );
};

export default Home;
