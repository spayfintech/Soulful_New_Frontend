import {
  Heart,
  ShoppingCart,
  User,
  Search,
  Menu,
  Shield,
  X,
  ChevronDown,
} from "lucide-react";

import { useNavigate, useLocation } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";

import { logout as logoutAction } from "../../app/slices/authSlice";
import {
  selectCartItemCount,
  selectCartItems,
} from "../../app/slices/cartSlice";

import { getImageUrl } from "../../utils/getImageUrl";
import axiosInstance from "../../api/axiosInstance";
import TopBar from "./TopBar";
import "../../styles/header.css";
import usePermissions from "../../api/hooks/usePermissions";

/**
 * ============================================================
 * CONFIGURATION
 * ============================================================
 *
 * Change ONLY this value if your backend uses another endpoint.
 *
 * Example:
 * "/categories"
 * "/product-categories"
 * "/categories/active"
 */
const CATEGORY_API_ENDPOINT = "/categories";

/**
 * Maximum categories shown in desktop navigation.
 *
 * If you have many categories, the remaining categories
 * will automatically appear under "More".
 */
const MAX_DESKTOP_CATEGORIES = 7;

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  const searchInputRef = useRef(null);

  const { user } = useSelector((state) => state.auth);
  const { can, permissions } = usePermissions();

  const cartItemCount = useSelector(selectCartItemCount);
  const cartItems = useSelector(selectCartItems);

  const wishlistCount = useSelector(
    (state) => state.wishlist?.items?.length || 0
  );

  /**
   * ============================================================
   * STATE
   * ============================================================
   */

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState(false);

  const [moreOpen, setMoreOpen] = useState(false);

  /**
   * ============================================================
   * FETCH CATEGORIES
   * ============================================================
   *
   * Categories are fetched directly from backend.
   *
   * No hard-coded category names.
   * No hard-coded category routes.
   */

  const fetchCategories = useCallback(async () => {
    try {
      setCategoriesLoading(true);
      setCategoriesError(false);

      const response = await axiosInstance.get(CATEGORY_API_ENDPOINT);

      /**
       * Support common Laravel response structures:
       *
       * { data: [...] }
       * { data: { data: [...] } }
       * { categories: [...] }
       * [...]
       */

      const responseData = response?.data;

      let rawCategories = [];

      if (Array.isArray(responseData)) {
        rawCategories = responseData;
      } else if (Array.isArray(responseData?.data)) {
        rawCategories = responseData.data;
      } else if (Array.isArray(responseData?.data?.data)) {
        rawCategories = responseData.data.data;
      } else if (Array.isArray(responseData?.categories)) {
        rawCategories = responseData.categories;
      } else if (Array.isArray(responseData?.data?.categories)) {
        rawCategories = responseData.data.categories;
      }

      /**
       * Normalize categories so the frontend can work with
       * different backend field naming conventions.
       */

      const normalizedCategories = rawCategories
        .map((category) => {
          if (!category) return null;

          const id =
            category.id ??
            category.category_id ??
            category.uuid ??
            category.slug;

          const name =
            category.name ??
            category.category_name ??
            category.title ??
            "";

          const slug =
            category.slug ??
            category.category_slug ??
            createSlug(name);

          const isActive =
            category.is_active ??
            category.active ??
            category.status ??
            true;

          return {
            ...category,
            id,
            name: String(name).trim(),
            slug: String(slug).trim(),
            isActive:
              isActive === true ||
              isActive === 1 ||
              isActive === "1" ||
              isActive === "active",
          };
        })
        .filter(
          (category) =>
            category &&
            category.id &&
            category.name &&
            category.slug &&
            category.isActive
        );

      /**
       * Remove duplicate categories.
       *
       * This protects the navigation if backend accidentally
       * returns duplicate records.
       */

      const uniqueCategories = Array.from(
        new Map(
          normalizedCategories.map((category) => [
            String(category.id),
            category,
          ])
        ).values()
      );

      /**
       * Sort categories by backend ordering if available.
       * Otherwise alphabetical ordering is used.
       */

      uniqueCategories.sort((a, b) => {
        const orderA =
          Number(a.sort_order ?? a.order ?? a.position ?? 999999);

        const orderB =
          Number(b.sort_order ?? b.order ?? b.position ?? 999999);

        if (orderA !== orderB) {
          return orderA - orderB;
        }

        return a.name.localeCompare(b.name);
      });

      setCategories(uniqueCategories);
    } catch (error) {
      console.error("Failed to fetch categories:", error);

      setCategories([]);
      setCategoriesError(true);
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  /**
   * Fetch categories when Header mounts.
   *
   * This means deleting/adding categories in admin will be
   * reflected when the Header is loaded again.
   */

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  /**
   * ============================================================
   * OPTIONAL LIVE CATEGORY REFRESH
   * ============================================================
   *
   * Refresh when user returns to the browser tab.
   *
   * Useful when admin changes categories in another tab.
   */

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchCategories();
      }
    };

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    return () => {
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );
    };
  }, [fetchCategories]);

  /**
   * ============================================================
   * SEARCH
   * ============================================================
   */

  useEffect(() => {
    const timeout = setTimeout(async () => {
      const searchQuery = query.trim();

      if (!searchQuery) {
        setSuggestions([]);
        setShowSuggestions(false);
        return;
      }

      try {
        const response = await axiosInstance.get("/products/search", {
          params: {
            q: searchQuery,
          },
        });

        setSuggestions(response?.data?.data?.data || []);
        setShowSuggestions(true);
      } catch (error) {
        console.error("Search failed:", error);

        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 350);

    return () => clearTimeout(timeout);
  }, [query]);

  /**
   * ============================================================
   * LOGOUT
   * ============================================================
   */

  const handleLogout = async () => {
    try {
      await axiosInstance.post("/auth/logout");
    } catch (error) {
      console.error("Logout request failed:", error);
    }

    dispatch(logoutAction());

    setProfileOpen(false);

    navigate("/login");
  };

  /**
   * ============================================================
   * OUTSIDE CLICK
   * ============================================================
   */

  useEffect(() => {
    const handleTouchOutside = (event) => {
      if (
        profileOpen &&
        !event.target.closest(".profile-dropdown") &&
        !event.target.closest(".profile-trigger")
      ) {
        setProfileOpen(false);
      }
    };

    document.addEventListener("touchstart", handleTouchOutside);

    return () => {
      document.removeEventListener(
        "touchstart",
        handleTouchOutside
      );
    };
  }, [profileOpen]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        searchInputRef.current &&
        !searchInputRef.current.contains(event.target)
      ) {
        setShowSuggestions(false);
      }

      if (!event.target.closest(".more-categories-menu")) {
        setMoreOpen(false);
      }
    };

    document.addEventListener(
      "mousedown",
      handleClickOutside
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
    };
  }, []);

  /**
   * ============================================================
   * NAVIGATION
   * ============================================================
   */

  const handleNavigation = useCallback(
    (path) => {
      navigate(path);

      setMobileMenu(false);
      setProfileOpen(false);
      setMoreOpen(false);
    },
    [navigate]
  );

  /**
   * ============================================================
   * CATEGORY NAVIGATION
   * ============================================================
   *
   * IMPORTANT:
   *
   * We use the category slug coming from backend.
   *
   * Example:
   *
   * Men's Fashion
   *       ↓
   * mens-fashion
   *       ↓
   * /category/mens-fashion
   */

  const handleCategoryNavigation = useCallback(
    (category) => {
      if (!category?.slug) return;

      handleNavigation(`/category/${category.slug}`);
    },
    [handleNavigation]
  );

  /**
   * ============================================================
   * ADMIN ACCESS
   * ============================================================
   */

  const hasAdminAccess = useMemo(() => {
    if (!permissions || permissions.length === 0) {
      return false;
    }

    /**
     * String permission format
     */

    if (typeof permissions[0] === "string") {
      return permissions.some(
        (permission) =>
          permission === "dashboard.view" ||
          permission === "vendor.dashboard.view" ||
          permission.includes("dashboard")
      );
    }

    /**
     * Object permission format
     */

    return permissions.some(
      (permission) =>
        (permission.module === "dashboard" &&
          permission.action === "view") ||
        (permission.module === "vendor.dashboard" &&
          permission.action === "view")
    );
  }, [permissions, can]);

  /**
   * ============================================================
   * DESKTOP CATEGORY LIMIT
   * ============================================================
   */

  const visibleDesktopCategories = useMemo(() => {
    return categories.slice(0, MAX_DESKTOP_CATEGORIES);
  }, [categories]);

  const moreCategories = useMemo(() => {
    return categories.slice(MAX_DESKTOP_CATEGORIES);
  }, [categories]);

  /**
   * ============================================================
   * CURRENT CATEGORY
   * ============================================================
   */

  const isCategoryActive = useCallback(
    (category) => {
      if (!category?.slug) return false;

      return (
        location.pathname ===
          `/category/${category.slug}` ||
        location.pathname.startsWith(
          `/category/${category.slug}/`
        )
      );
    },
    [location.pathname]
  );

  return (
    <header className="w-full bg-white border-b shadow-sm">
      <TopBar />

      {/* ======================================================
          MAIN HEADER
          ====================================================== */}

      <div className="flex items-center justify-between px-4 md:px-6 lg:px-8 py-3 gap-3">
        {/* ====================================================
            LEFT - LOGO
            ==================================================== */}

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="md:hidden"
            onClick={() => setMobileMenu(true)}
            aria-label="Open menu"
          >
            <Menu size={24} />
          </button>

          <h1
            className="text-xl md:text-2xl font-extrabold cursor-pointer tracking-tight whitespace-nowrap"
            onClick={() => handleNavigation("/")}
          >
            <span className="text-[#7a1c3d]">
              Soulful
            </span>{" "}
            <span className="text-black">
              Overseas
            </span>
          </h1>
        </div>

        {/* ====================================================
            DESKTOP SEARCH
            ==================================================== */}

        <div
          className="hidden md:flex flex-1 max-w-xl relative"
          ref={searchInputRef}
        >
          <div className="flex items-center w-full border border-gray-200 rounded-full overflow-hidden bg-gray-50 hover:bg-white transition">
            <Search
              size={16}
              className="ml-3 text-gray-400"
            />

            <input
              type="text"
              placeholder="What are you looking for?"
              value={query}
              onChange={(event) =>
                setQuery(event.target.value)
              }
              className="w-full px-2 py-2 bg-transparent outline-none text-sm"
            />

            <button
              type="button"
              onClick={() => {
                if (query.trim()) {
                  navigate(
                    `/search?q=${encodeURIComponent(
                      query.trim()
                    )}`
                  );

                  setShowSuggestions(false);
                }
              }}
              className="bg-[#7a1c3d] text-white px-4 py-2 text-sm font-medium hover:bg-[#5f132e] transition cursor-pointer whitespace-nowrap"
            >
              Search
            </button>
          </div>

          {/* SEARCH SUGGESTIONS */}

          {showSuggestions &&
            suggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white shadow-xl rounded-lg overflow-hidden z-50 max-h-96 overflow-y-auto">
                {suggestions
                  .slice(0, 8)
                  .map((item) => {
                    const imageUrl =
                      item.images?.find(
                        (image) => image.is_primary
                      )?.image_url ||
                      item.images?.[0]?.image_url;

                    return (
                      <div
                        key={item.id}
                        className="flex gap-3 p-3 hover:bg-gray-50 cursor-pointer border-b"
                        onClick={() => {
                          navigate(
                            `/product/${item.slug}`
                          );

                          setQuery("");
                          setShowSuggestions(false);
                        }}
                      >
                        <img
                          src={
                            getImageUrl(imageUrl) ||
                            "/placeholder.jpg"
                          }
                          alt={item.name}
                          className="w-10 h-10 object-cover rounded"
                        />

                        <div className="flex-1">
                          <p className="text-sm font-medium line-clamp-1">
                            {item.name}
                          </p>

                          <p className="text-sm text-gray-500">
                            ₹{item.price}
                          </p>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
        </div>

        {/* ====================================================
            RIGHT - ACTION ICONS
            ==================================================== */}

        <div className="flex items-center gap-3 md:gap-4">
          {/* MOBILE SEARCH */}

          <button
            type="button"
            className="md:hidden"
            onClick={() => {
              const searchTerm = window.prompt(
                "Search products:"
              );

              if (searchTerm?.trim()) {
                navigate(
                  `/search?q=${encodeURIComponent(
                    searchTerm.trim()
                  )}`
                );
              }
            }}
            aria-label="Search"
          >
            <Search
              size={20}
              className="text-gray-700"
            />
          </button>

          {/* WISHLIST */}

          <div
            onClick={() =>
              handleNavigation("/wishlist")
            }
            className="relative cursor-pointer group"
          >
            <Heart
              size={20}
              className="text-gray-700 group-hover:text-[#7a1c3d] transition"
            />

            {wishlistCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-[#7a1c3d] text-white text-[9px] px-1 py-0.5 rounded-full min-w-[16px] text-center leading-none">
                {wishlistCount > 99
                  ? "99+"
                  : wishlistCount}
              </span>
            )}
          </div>

          {/* CART */}

          <div
            onClick={() =>
              handleNavigation("/cart")
            }
            className="relative cursor-pointer group"
          >
            <ShoppingCart
              size={20}
              className="text-gray-700 group-hover:text-[#7a1c3d] transition"
            />

            {cartItemCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-[#7a1c3d] text-white text-[9px] px-1 py-0.5 rounded-full min-w-[16px] text-center leading-none">
                {cartItemCount > 99
                  ? "99+"
                  : cartItemCount}
              </span>
            )}
          </div>

          {/* PROFILE */}

          <div
            className="relative"
            onClick={() => {
              if (window.innerWidth < 768) {
                setProfileOpen(
                  (previous) => !previous
                );
              }
            }}
            onMouseEnter={() => {
              if (window.innerWidth >= 768) {
                setProfileOpen(true);
              }
            }}
            onMouseLeave={() => {
              if (window.innerWidth >= 768) {
                setProfileOpen(false);
              }
            }}
          >
            <div className="flex items-center gap-1.5 cursor-pointer profile-trigger">
              <div className="w-8 h-8 rounded-full bg-[#f3e8ee] flex items-center justify-center text-[#7a1c3d] font-semibold text-xs shadow-sm hover:shadow-md transition">
                {user?.name?.[0]?.toUpperCase() ||
                  "A"}
              </div>

              <div className="hidden lg:flex flex-col leading-tight">
                <span className="text-[10px] text-gray-400">
                  Welcome
                </span>

                <span className="text-xs font-semibold text-gray-800">
                  {user?.name?.split(" ")[0] ||
                    "Account"}
                </span>
              </div>
            </div>

            {/* PROFILE DROPDOWN */}

            <div
              className={`absolute right-0 top-full pt-2 z-50 transition-all duration-200 profile-dropdown ${
                profileOpen
                  ? "opacity-100 visible translate-y-0"
                  : "opacity-0 invisible translate-y-2"
              }`}
            >
              <div className="w-52 bg-white shadow-2xl rounded-xl py-2 border border-gray-100">
                {user ? (
                  <>
                    <div
                      onClick={() => {
                        handleNavigation(
                          "/account"
                        );

                        setProfileOpen(false);
                      }}
                      className="px-4 py-2 text-sm hover:bg-gray-50 cursor-pointer transition flex items-center gap-2"
                    >
                      <User
                        size={14}
                        className="text-gray-500"
                      />

                      My Profile
                    </div>

                    <div
                      onClick={handleLogout}
                      className="px-4 py-2 text-sm hover:bg-gray-50 cursor-pointer text-red-500 transition"
                    >
                      Logout
                    </div>
                  </>
                ) : (
                  <div
                    onClick={() => {
                      handleNavigation(
                        "/login"
                      );

                      setProfileOpen(false);
                    }}
                    className="px-4 py-2 text-sm hover:bg-gray-50 cursor-pointer transition"
                  >
                    Login / Register
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================
          DESKTOP NAVIGATION
          ====================================================== */}

      <nav className="border-t border-gray-100 hidden md:block bg-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex items-center justify-center gap-4 lg:gap-5 py-2.5 flex-wrap">

            {/* HOME */}

            <button
              type="button"
              onClick={() =>
                handleNavigation("/")
              }
              className={`relative whitespace-nowrap text-sm font-medium transition-colors ${
                location.pathname === "/"
                  ? "text-[#7A1C3D]"
                  : "text-gray-700 hover:text-[#7A1C3D]"
              }`}
            >
              Home

              <span
                className={`absolute left-0 -bottom-1 h-0.5 bg-[#7A1C3D] transition-all duration-300 ${
                  location.pathname === "/"
                    ? "w-full"
                    : "w-0"
                }`}
              />
            </button>

            {/* SHOP ALL */}

            <button
              type="button"
              onClick={() =>
                handleNavigation("/shop")
              }
              className={`relative whitespace-nowrap text-sm font-medium transition-colors ${
                location.pathname === "/shop"
                  ? "text-[#7A1C3D]"
                  : "text-gray-700 hover:text-[#7A1C3D]"
              }`}
            >
              Shop All

              <span
                className={`absolute left-0 -bottom-1 h-0.5 bg-[#7A1C3D] transition-all duration-300 ${
                  location.pathname === "/shop"
                    ? "w-full"
                    : "w-0"
                }`}
              />
            </button>

            {/* ABOUT */}

            <div className="relative group">
              <button
                type="button"
                className="relative whitespace-nowrap text-sm font-medium text-gray-700 hover:text-[#7A1C3D] transition-colors"
              >
                About

                <span className="absolute left-0 -bottom-1 h-0.5 bg-[#7A1C3D] w-0 group-hover:w-full transition-all duration-300" />
              </button>

              <div className="absolute left-0 top-full pt-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                <div className="w-44 bg-white shadow-lg rounded-lg py-1 border border-gray-100">
                  <button
                    type="button"
                    onClick={() =>
                      handleNavigation(
                        "/about"
                      )
                    }
                    className="block w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-[#7A1C3D] transition-colors"
                  >
                    About Us
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleNavigation(
                        "/contact"
                      )
                    }
                    className="block w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-[#7A1C3D] transition-colors"
                  >
                    Contact Us
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleNavigation(
                        "/reviews"
                      )
                    }
                    className="block w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-[#7A1C3D] transition-colors"
                  >
                    Reviews
                  </button>
                </div>
              </div>
            </div>

            {/* SOULFUL SPECIAL */}

            <button
              type="button"
              onClick={() =>
                handleNavigation(
                  "/soulful-special"
                )
              }
              className={`relative whitespace-nowrap text-sm font-medium transition-colors ${
                location.pathname ===
                "/soulful-special"
                  ? "text-[#7A1C3D]"
                  : "text-gray-700 hover:text-[#7A1C3D]"
              }`}
            >
              Soulful Special

              <span
                className={`absolute left-0 -bottom-1 h-0.5 bg-[#7A1C3D] transition-all duration-300 ${
                  location.pathname ===
                  "/soulful-special"
                    ? "w-full"
                    : "w-0"
                }`}
              />
            </button>

            {/* SEPARATOR */}

            {categories.length > 0 && (
              <span className="text-gray-300 text-sm">
                |
              </span>
            )}

            {/* ==================================================
                DYNAMIC CATEGORIES
                ================================================== */}

            {categoriesLoading ? (
              <div className="flex items-center gap-2">
                <span className="w-14 h-4 bg-gray-100 rounded animate-pulse" />
                <span className="w-16 h-4 bg-gray-100 rounded animate-pulse" />
                <span className="w-14 h-4 bg-gray-100 rounded animate-pulse" />
              </div>
            ) : categoriesError ? (
              <button
                type="button"
                onClick={fetchCategories}
                className="text-xs text-gray-500 hover:text-[#7A1C3D]"
              >
                Retry categories
              </button>
            ) : (
              <>
                {visibleDesktopCategories.map(
                  (category) => {
                    const active =
                      isCategoryActive(
                        category
                      );

                    return (
                      <button
                        type="button"
                        key={
                          category.id
                        }
                        onClick={() =>
                          handleCategoryNavigation(
                            category
                          )
                        }
                        className={`group relative whitespace-nowrap text-sm transition-colors ${
                          active
                            ? "text-[#7A1C3D] font-semibold"
                            : "text-gray-600 hover:text-[#7A1C3D]"
                        }`}
                      >
                        {category.name}

                        <span
                          className={`absolute left-0 -bottom-1 h-0.5 bg-[#7A1C3D] transition-all duration-300 ${
                            active
                              ? "w-full"
                              : "w-0 group-hover:w-full"
                          }`}
                        />
                      </button>
                    );
                  }
                )}

                {/* ==============================================
                    MORE CATEGORIES
                    ============================================== */}

                {moreCategories.length >
                  0 && (
                  <div className="relative more-categories-menu">
                    <button
                      type="button"
                      onClick={() =>
                        setMoreOpen(
                          (previous) =>
                            !previous
                        )
                      }
                      className="flex items-center gap-1 whitespace-nowrap text-sm font-medium text-gray-600 hover:text-[#7A1C3D] transition-colors"
                    >
                      More

                      <ChevronDown
                        size={14}
                        className={`transition-transform ${
                          moreOpen
                            ? "rotate-180"
                            : ""
                        }`}
                      />
                    </button>

                    <div
                      className={`absolute right-0 top-full pt-2 z-50 transition-all duration-200 ${
                        moreOpen
                          ? "opacity-100 visible translate-y-0"
                          : "opacity-0 invisible translate-y-2"
                      }`}
                    >
                      <div className="w-56 bg-white shadow-xl rounded-xl py-2 border border-gray-100 max-h-80 overflow-y-auto">
                        {moreCategories.map(
                          (category) => {
                            const active =
                              isCategoryActive(
                                category
                              );

                            return (
                              <button
                                type="button"
                                key={
                                  category.id
                                }
                                onClick={() =>
                                  handleCategoryNavigation(
                                    category
                                  )
                                }
                                className={`block w-full text-left px-4 py-2.5 text-sm transition-colors ${
                                  active
                                    ? "bg-[#7a1c3d]/5 text-[#7a1c3d] font-semibold"
                                    : "text-gray-700 hover:bg-gray-50 hover:text-[#7a1c3d]"
                                }`}
                              >
                                {
                                  category.name
                                }
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ADMIN */}

            {hasAdminAccess && (
              <button
                type="button"
                onClick={() =>
                  handleNavigation(
                    "/dashboard"
                  )
                }
                className="relative overflow-hidden flex items-center justify-center w-7 h-7 rounded-full bg-[#7A1C3D]/10 hover:bg-[#7A1C3D] transition-all duration-300 group"
                title="Admin Panel"
              >
                <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent header-admin-shine" />

                <Shield className="w-3.5 h-3.5 text-[#7A1C3D] group-hover:text-white transition duration-300" />
              </button>
            )}
          </div>
        </div>
      </nav>

      {/* ======================================================
          MOBILE MENU
          ====================================================== */}

      {mobileMenu && (
        <>
          {/* BACKDROP */}

          <div
            className="fixed inset-0 bg-black/50 z-40 md:hidden"
            onClick={() =>
              setMobileMenu(false)
            }
          />

          {/* DRAWER */}

          <div className="fixed left-0 top-0 bottom-0 w-80 max-w-[85vw] bg-white shadow-xl z-50 md:hidden flex flex-col mobile-menu-drawer">
            
            {/* DRAWER HEADER */}

            <div className="p-4 border-b flex justify-between items-center sticky top-0 bg-white">
              <span className="font-bold text-[#7a1c3d] text-lg">
                Menu
              </span>

              <button
                type="button"
                onClick={() =>
                  setMobileMenu(false)
                }
                className="p-1"
                aria-label="Close menu"
              >
                <X size={22} />
              </button>
            </div>

            {/* DRAWER CONTENT */}

            <div className="flex-1 overflow-y-auto p-4">
              <div className="space-y-3">

                {/* HOME */}

                <button
                  type="button"
                  onClick={() =>
                    handleNavigation("/")
                  }
                  className="block w-full text-left py-2 text-gray-700 hover:text-[#7a1c3d] cursor-pointer font-medium"
                >
                  Home
                </button>

                {/* SHOP */}

                <button
                  type="button"
                  onClick={() =>
                    handleNavigation("/shop")
                  }
                  className="block w-full text-left py-2 text-gray-700 hover:text-[#7a1c3d] cursor-pointer font-medium"
                >
                  Shop All
                </button>

                {/* ABOUT */}

                <button
                  type="button"
                  onClick={() =>
                    handleNavigation("/about")
                  }
                  className="block w-full text-left py-2 text-gray-700 hover:text-[#7a1c3d] cursor-pointer font-medium"
                >
                  About Us
                </button>

                {/* CONTACT */}

                <button
                  type="button"
                  onClick={() =>
                    handleNavigation("/contact")
                  }
                  className="block w-full text-left py-2 text-gray-700 hover:text-[#7a1c3d] cursor-pointer font-medium"
                >
                  Contact Us
                </button>

                {/* SOULFUL SPECIAL */}

                <button
                  type="button"
                  onClick={() =>
                    handleNavigation(
                      "/soulful-special"
                    )
                  }
                  className="block w-full text-left py-2 text-gray-700 hover:text-[#7a1c3d] cursor-pointer font-medium"
                >
                  Soulful Special
                </button>

                {/* ADMIN */}

                {hasAdminAccess && (
                  <button
                    type="button"
                    onClick={() =>
                      handleNavigation(
                        "/dashboard"
                      )
                    }
                    className="block w-full text-left py-2 text-gray-700 hover:text-[#7a1c3d] cursor-pointer font-medium flex items-center gap-2"
                  >
                    <Shield size={18} />

                    Admin Panel
                  </button>
                )}

                {/* ==================================================
                    DYNAMIC MOBILE CATEGORIES
                    ================================================== */}

                {categories.length > 0 && (
                  <div className="pt-2 border-t">
                    <p className="text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">
                      Shop by Category
                    </p>

                    <div className="grid grid-cols-2 gap-2">
                      {categories.map(
                        (category) => {
                          const active =
                            isCategoryActive(
                              category
                            );

                          return (
                            <button
                              type="button"
                              key={
                                category.id
                              }
                              onClick={() =>
                                handleCategoryNavigation(
                                  category
                                )
                              }
                              className={`py-2 px-2 text-sm text-left cursor-pointer rounded-md transition ${
                                active
                                  ? "text-[#7a1c3d] bg-[#7a1c3d]/5 font-semibold"
                                  : "text-gray-700 hover:text-[#7a1c3d] hover:bg-gray-50"
                              }`}
                            >
                              {
                                category.name
                              }
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                )}

                {/* CATEGORY LOADING */}

                {categoriesLoading && (
                  <div className="pt-2 border-t">
                    <p className="text-xs font-semibold text-gray-500 mb-2 uppercase tracking-wide">
                      Shop by Category
                    </p>

                    <div className="grid grid-cols-2 gap-2">
                      {Array.from({
                        length: 6,
                      }).map(
                        (_, index) => (
                          <div
                            key={index}
                            className="h-9 bg-gray-100 rounded-md animate-pulse"
                          />
                        )
                      )}
                    </div>
                  </div>
                )}

                {/* CATEGORY ERROR */}

                {categoriesError && (
                  <button
                    type="button"
                    onClick={
                      fetchCategories
                    }
                    className="w-full text-sm text-[#7a1c3d] py-2"
                  >
                    Failed to load categories.
                    Tap to retry.
                  </button>
                )}

                {/* MOBILE SEARCH */}

                <div className="border-t pt-3">
                  <div className="flex border rounded-lg overflow-hidden">
                    <input
                      value={query}
                      onChange={(event) =>
                        setQuery(
                          event.target.value
                        )
                      }
                      className="flex-1 px-3 py-2 outline-none text-sm"
                      placeholder="Search products..."
                    />

                    <button
                      type="button"
                      onClick={() => {
                        if (
                          query.trim()
                        ) {
                          navigate(
                            `/search?q=${encodeURIComponent(
                              query.trim()
                            )}`
                          );

                          setMobileMenu(
                            false
                          );
                        }
                      }}
                      className="bg-[#7a1c3d] px-4 text-white"
                      aria-label="Search"
                    >
                      <Search size={18} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </header>
  );
};

/**
 * ============================================================
 * HELPERS
 * ============================================================
 */

/**
 * Create a URL-safe slug if backend doesn't provide one.
 */
function createSlug(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export default Header;