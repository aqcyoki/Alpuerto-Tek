import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bike,
  CheckCircle2,
  Headset,
  Loader2,
  LogIn,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserPlus,
} from 'lucide-react';
import { DashboardBannerImage } from '../components/CommonComponents';
import { DingalanMapPinPicker } from '../components/DingalanMapComponents';
import { isBootstrapAdminEmail } from '../data/pabiliStore';
import { DingalanBarangay, DingalanGeo } from '../geo/dingalanGeo';
import {
  DashboardRole,
  DASHBOARD_ROLE_META,
  DEFAULT_LIVE_APP_STATS,
  DEFAULT_STORE_CATEGORIES,
  LiveAppStats,
  PendingRegistrationDraft,
} from '../types/pabili';

interface ValidationErrors {
  name?: string;
  email?: string;
  phone?: string;
  storeName?: string;
  businessPermitNumber?: string;
  fullAddress?: string;
  pin?: string;
}

export function AuthScreen({
  landingBannerImageData,
  barangays = DingalanGeo.BARANGAYS,
  storeCategories = DEFAULT_STORE_CATEGORIES,
  liveStats = DEFAULT_LIVE_APP_STATS,
  signedInGoogleUser,
  onSubmitRegistration,
  onGoogleSignIn,
}: {
  landingBannerImageData?: string;
  barangays?: DingalanBarangay[];
  storeCategories?: string[];
  liveStats?: LiveAppStats;
  signedInGoogleUser?: { email: string; displayName: string } | null;
  onSubmitRegistration: (
    draft: PendingRegistrationDraft
  ) => Promise<string | null>;
  onGoogleSignIn: () => Promise<string | null>;
}) {
  const availableStoreCategories =
    storeCategories.length > 0 ? storeCategories : DEFAULT_STORE_CATEGORIES;

  // 0 = Register, 1 = Log In (default)
  const [authMode, setAuthMode] = useState<0 | 1>(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [selectedRegRole, setSelectedRegRole] = useState<DashboardRole | null>(
    null
  );
  const [pendingConsentRole, setPendingConsentRole] =
    useState<DashboardRole | null>(null);
  const [consentDeclinedNotice, setConsentDeclinedNotice] = useState(false);

  const [name, setName] = useState(signedInGoogleUser?.displayName || '');
  const [email, setEmail] = useState(signedInGoogleUser?.email || '');
  const [phone, setPhone] = useState('');
  const [fullAddress, setFullAddress] = useState('');
  const [barangay, setBarangay] = useState(
    barangays[0]?.name || 'Brgy. Poblacion (Town Proper)'
  );
  const [storeName, setStoreName] = useState('');
  const [storeCategory, setStoreCategory] = useState(
    availableStoreCategories[0] || 'Carinderia'
  );
  const [businessPermitNumber, setBusinessPermitNumber] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [pinLat, setPinLat] = useState(
    barangays[0]?.lat || DingalanGeo.CENTER_LAT
  );
  const [pinLng, setPinLng] = useState(
    barangays[0]?.lng || DingalanGeo.CENTER_LNG
  );
  const [insideDingalan, setInsideDingalan] = useState(
    DingalanGeo.isInsideDingalan(
      barangays[0]?.lat || DingalanGeo.CENTER_LAT,
      barangays[0]?.lng || DingalanGeo.CENTER_LNG
    )
  );
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const isAdminOnline =
    liveStats.adminOnline &&
    liveStats.adminLastSeenMs > 0 &&
    nowMs - liveStats.adminLastSeenMs < 150000;

  useEffect(() => {
    if (signedInGoogleUser?.email) {
      setEmail(signedInGoogleUser.email);
      if (!name.trim() && signedInGoogleUser.displayName) {
        setName(signedInGoogleUser.displayName);
      }
    }
  }, [signedInGoogleUser?.email, signedInGoogleUser?.displayName, name]);

  useEffect(() => {
    if (!availableStoreCategories.includes(storeCategory)) {
      setStoreCategory(availableStoreCategories[0] || 'Carinderia');
    }
  }, [availableStoreCategories, storeCategory]);

  const isMapRole =
    selectedRegRole === DashboardRole.CUSTOMER ||
    selectedRegRole === DashboardRole.MERCHANT ||
    selectedRegRole === DashboardRole.RIDER;

  const computeValidationErrors = (): ValidationErrors => {
    const errs: ValidationErrors = {};

    if (name.trim().length === 0) {
      errs.name = 'Ilagay ang iyong buong pangalan.';
    } else if (name.trim().length < 2) {
      errs.name = 'Masyadong maikli ang pangalan (minimum 2 characters).';
    }

    const trimmedEmail = (signedInGoogleUser?.email || email).trim();
    if (!trimmedEmail) {
      errs.email = 'Ilagay ang iyong Gmail address.';
    } else if (!trimmedEmail.includes('@')) {
      errs.email =
        "Kulang ng '@' ang Gmail address mo (halimbawa: juan@gmail.com).";
    } else {
      const parts = trimmedEmail.split('@');
      if (parts.length !== 2 || !parts[0] || !parts[1].includes('.')) {
        errs.email =
          'Hindi valid ang email format (halimbawa: juan@gmail.com).';
      }
    }

    const rawDigits = phone.replace(/\D/g, '');
    const normalizedDigits = DingalanGeo.normalizePhoneNumber(phone);
    if (rawDigits.length === 0) {
      errs.phone = 'Ilagay ang iyong 11-digit cellphone number.';
    } else if (normalizedDigits.length !== 11) {
      errs.phone = `${normalizedDigits.length} digits lang ang nilagay mo — kailangan ay 11 digits (halimbawa: 09171234567).`;
    } else if (!normalizedDigits.startsWith('09')) {
      errs.phone =
        'Dapat magsimula sa 09 ang cellphone number (halimbawa: 09171234567).';
    }

    if (selectedRegRole === DashboardRole.MERCHANT) {
      if (storeName.trim().length === 0) {
        errs.storeName = 'Ilagay ang pangalan ng iyong tindahan.';
      } else if (storeName.trim().length < 2) {
        errs.storeName =
          'Masyadong maikli ang pangalan ng tindahan (minimum 2 characters).';
      }

      if (businessPermitNumber.trim().length === 0) {
        errs.businessPermitNumber = 'Ilagay ang iyong Business Permit Number.';
      } else if (businessPermitNumber.trim().length < 4) {
        errs.businessPermitNumber =
          'Kulang ang Business Permit Number (minimum 4 characters, hal. BP-2026-001).';
      }
    }

    if (isMapRole) {
      if (fullAddress.trim().length === 0) {
        errs.fullAddress = 'Ilagay ang iyong kumpletong address sa Dingalan.';
      } else if (fullAddress.trim().length < 3) {
        errs.fullAddress =
          'Kulang ang address (minimum 3 characters, hal. Purok 2, Brgy. Poblacion).';
      }
      if (!insideDingalan) {
        errs.pin =
          'Nasa labas ng Dingalan, Aurora ang pin mo. I-tap o i-drag ang pin sa loob ng Dingalan map.';
      }
    }

    return errs;
  };

  const validationErrors = computeValidationErrors();
  const showFieldError = (field: keyof ValidationErrors) =>
    touched[field] || attemptedSubmit ? validationErrors[field] : undefined;

  const markTouched = (field: string) =>
    setTouched((prev) => ({ ...prev, [field]: true }));

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRegRole || submitting) return;
    setAttemptedSubmit(true);
    setErrorMessage(null);

    const errs = computeValidationErrors();
    const firstError = Object.values(errs).find(Boolean);
    if (firstError) {
      setErrorMessage(firstError);
      return;
    }

    setSubmitting(true);
    try {
      const err = await onSubmitRegistration({
        role: selectedRegRole,
        name: name.trim(),
        email: (signedInGoogleUser?.email || email).trim(),
        phone: phone.trim(),
        fullAddress: fullAddress.trim(),
        barangay: barangay.trim(),
        pinLat,
        pinLng,
        storeName: storeName.trim(),
        storeCategory: storeCategory.trim(),
        businessPermitNumber: businessPermitNumber.trim(),
        referralCode: referralCode.trim(),
        consentAccepted: true,
      });
      if (err) setErrorMessage(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLoginClick = async () => {
    if (submitting) return;
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const err = await onGoogleSignIn();
      if (err) setErrorMessage(err);
    } finally {
      setSubmitting(false);
    }
  };

  const isAdminSignedIn = isBootstrapAdminEmail(signedInGoogleUser?.email);

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F3F9FF] to-[#E6F3FD] py-5 px-4">
      <div className="max-w-[660px] mx-auto space-y-4">
        {/* Hero Banner (Admin customizable) */}
        <div className="relative w-full aspect-video rounded-3xl overflow-hidden shadow-sm border border-[#BDDDF4]/80 bg-[#082F49]">
          <DashboardBannerImage
            imageData={landingBannerImageData}
            fallbackSrc="/assets/images/img_pabili_hero.jpg"
            alt="Pabili Po local town street food delivery"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/65 via-black/30 to-transparent pointer-events-none" />
          <div className="absolute bottom-0 left-0 right-0 px-4 sm:px-5 pb-2.5 sm:pb-3 pt-4 flex items-end gap-3">
            <img
              src="/assets/aistudio/Podkova_3ce4c640.png"
              alt="Pabili Po logo"
              className="w-13 h-13 sm:w-15 sm:h-15 rounded-full bg-white p-0.5 object-contain shadow-md shrink-0"
            />
            <div className="min-w-0 pb-0.5">
              <h1 className="font-hero text-[clamp(2rem,5.5vw,2.85rem)] font-extrabold tracking-[-0.02em] leading-none text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)] whitespace-nowrap">
                Pabili <span className="text-[#7DD3FC]">po!</span>
              </h1>
              <p className="text-xs text-[#E0F2FE] mt-0.5 leading-snug drop-shadow-[0_1px_4px_rgba(0,0,0,0.55)]">
                Suporta sa tindahan, sideline sa rider, sarap sa bawat bahay.
              </p>
            </div>
          </div>
        </div>

        {/* 4 Real-Time Live Platform Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <RolePreviewPill
            icon={<Store className="w-4.5 h-4.5 text-[#0284C7]" />}
            title="Small Business"
            subtitle={`${liveStats.openStoresCount} ${
              liveStats.openStoresCount === 1 ? 'Open Store' : 'Open Stores'
            }`}
          />
          <RolePreviewPill
            icon={<Bike className="w-4.5 h-4.5 text-[#0284C7]" />}
            title="Sideline Riders"
            subtitle={`${liveStats.activeRidersCount} ${
              liveStats.activeRidersCount === 1
                ? 'Active Rider'
                : 'Active Riders'
            }`}
          />
          <RolePreviewPill
            icon={<Headset className="w-4.5 h-4.5 text-[#0284C7]" />}
            title="Support"
            subtitle={isAdminOnline ? 'Admin Online' : 'Admin Offline'}
            statusDot={isAdminOnline ? 'online' : 'offline'}
          />
          <RolePreviewPill
            icon={<ShoppingBag className="w-4.5 h-4.5 text-[#0284C7]" />}
            title="Customer"
            subtitle={`${liveStats.totalOrdersCount} ${
              liveStats.totalOrdersCount === 1 ? 'Total Order' : 'Total Orders'
            }`}
          />
        </div>

        {/* Unified Register / Log In Card */}
        <div className="bg-white rounded-3xl p-4.5 shadow-sm border border-[#BDDDF4]/70 space-y-3.5">
          {/* Segment Switcher */}
          <div className="bg-[#E6F3FD] rounded-2xl p-1 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setAuthMode(0);
                setErrorMessage(null);
              }}
              className={`h-12 rounded-xl flex items-center justify-center gap-1.5 text-sm font-bold transition-colors cursor-pointer ${
                authMode === 0
                  ? 'bg-[#0284C7] text-white'
                  : 'text-[#4B6882] hover:text-[#0F2438]'
              }`}
            >
              <UserPlus className="w-4.5 h-4.5" />
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode(1);
                setErrorMessage(null);
              }}
              className={`h-12 rounded-xl flex items-center justify-center gap-1.5 text-sm font-bold transition-colors cursor-pointer ${
                authMode === 1
                  ? 'bg-[#0284C7] text-white'
                  : 'text-[#4B6882] hover:text-[#0F2438]'
              }`}
            >
              <LogIn className="w-4.5 h-4.5" />
              Log In
            </button>
          </div>

          {errorMessage && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-3 text-xs font-medium space-y-2">
              <p>{errorMessage}</p>
              {errorMessage.includes('Authorized Domains') &&
                typeof window !== 'undefined' && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(
                          window.location.hostname
                        );
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white border border-red-300 text-red-800 font-bold hover:bg-red-100 cursor-pointer"
                    >
                      Copy Domain
                    </button>
                    <a
                      href="https://console.firebase.google.com/project/silent-adapter-7n50x/authentication/settings"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-red-700 text-white font-bold hover:bg-red-800"
                    >
                      Open Firebase Auth Settings
                    </a>
                  </div>
                )}
            </div>
          )}

          {authMode === 0 ? (
            selectedRegRole === null ? (
              <div className="space-y-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F2438]">
                    Mag-register ng Account Role
                  </h2>
                  <p className="text-xs text-[#4B6882] mt-0.5">
                    Piliin ang iyong role (Customer, Merchant, o Rider). Instant access ang Customer, habang sina Merchant at Rider ay for Admin approval.
                  </p>
                </div>

                {consentDeclinedNotice && (
                  <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-2.5 text-xs">
                    Kailangan munang pumayag sa paggamit ng Location at Personal Information bago mag-register.
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <LandingRoleSelectorButton
                    role={DashboardRole.CUSTOMER}
                    icon={<ShoppingBag className="w-5 h-5 text-white" />}
                    hint="I buy food"
                    onClick={() => {
                      setConsentDeclinedNotice(false);
                      setPendingConsentRole(DashboardRole.CUSTOMER);
                    }}
                  />
                  <LandingRoleSelectorButton
                    role={DashboardRole.MERCHANT}
                    icon={<Store className="w-5 h-5 text-white" />}
                    hint="I sell food"
                    onClick={() => {
                      setConsentDeclinedNotice(false);
                      setPendingConsentRole(DashboardRole.MERCHANT);
                    }}
                  />
                  <LandingRoleSelectorButton
                    role={DashboardRole.RIDER}
                    icon={<Bike className="w-5 h-5 text-white" />}
                    hint="I deliver food"
                    onClick={() => {
                      setConsentDeclinedNotice(false);
                      setPendingConsentRole(DashboardRole.RIDER);
                    }}
                  />
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleRegisterSubmit}
                noValidate
                className="space-y-3"
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRegRole(null);
                      setAttemptedSubmit(false);
                      setTouched({});
                      setErrorMessage(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Change Role
                  </button>
                  <span className="inline-flex items-center gap-1 bg-[#D9EEFC] text-[#0C3654] text-[11px] font-bold px-2.5 py-1 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0EA5E9]" />
                    {DASHBOARD_ROLE_META[selectedRegRole].label} • Consent OK
                  </span>
                </div>

                <h2 className="font-display text-base font-bold text-[#0F2438]">
                  {DASHBOARD_ROLE_META[selectedRegRole].label} Registration Form
                </h2>

                <div>
                  <label className="block text-xs font-semibold text-[#4B6882] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onBlur={() => markTouched('name')}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Juan Dela Cruz"
                    className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                      showFieldError('name')
                        ? 'border-red-400 focus:ring-red-400 bg-red-50/40'
                        : 'border-[#BDDDF4] focus:ring-[#0284C7]'
                    }`}
                  />
                  {showFieldError('name') && (
                    <p className="text-[11px] text-red-600 font-medium mt-1">
                      {showFieldError('name')}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4B6882] mb-1">
                    Gmail Address
                  </label>
                  <input
                    type="email"
                    value={signedInGoogleUser?.email || email}
                    readOnly={Boolean(signedInGoogleUser?.email)}
                    onBlur={() => markTouched('email')}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="halimbawa@gmail.com"
                    className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                      signedInGoogleUser?.email
                        ? 'bg-[#E6F3FD]/60 border-[#BDDDF4] text-[#0F2438]'
                        : showFieldError('email')
                        ? 'border-red-400 focus:ring-red-400 bg-red-50/40'
                        : 'border-[#BDDDF4] focus:ring-[#0284C7]'
                    }`}
                  />
                  {signedInGoogleUser?.email ? (
                    <p className="text-[11px] text-[#0284C7] font-semibold mt-1">
                      ✓ Verified Google Account: {signedInGoogleUser.email}
                    </p>
                  ) : (
                    <p className="text-[11px] text-[#4B6882] mt-1">
                      Pag-submit mo, bubukas ang Google Sign-In popup para ma-verify ang iyong account.
                    </p>
                  )}
                  {showFieldError('email') && (
                    <p className="text-[11px] text-red-600 font-medium mt-1">
                      {showFieldError('email')}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4B6882] mb-1">
                    {selectedRegRole === DashboardRole.RIDER
                      ? 'Contact Number (11 digits: 09XXXXXXXXX)'
                      : 'Cellphone Number (11 digits: 09XXXXXXXXX)'}
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onBlur={() => markTouched('phone')}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09171234567"
                    className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                      showFieldError('phone')
                        ? 'border-red-400 focus:ring-red-400 bg-red-50/40'
                        : 'border-[#BDDDF4] focus:ring-[#0284C7]'
                    }`}
                  />
                  {showFieldError('phone') && (
                    <p className="text-[11px] text-red-600 font-medium mt-1">
                      {showFieldError('phone')}
                    </p>
                  )}
                </div>

                {selectedRegRole === DashboardRole.MERCHANT && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-[#4B6882] mb-1">
                        Business / Shop Name
                      </label>
                      <input
                        type="text"
                        value={storeName}
                        onBlur={() => markTouched('storeName')}
                        onChange={(e) => setStoreName(e.target.value)}
                        placeholder="Kusina ni Juan"
                        className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                          showFieldError('storeName')
                            ? 'border-red-400 focus:ring-red-400 bg-red-50/40'
                            : 'border-[#BDDDF4] focus:ring-[#0284C7]'
                        }`}
                      />
                      {showFieldError('storeName') && (
                        <p className="text-[11px] text-red-600 font-medium mt-1">
                          {showFieldError('storeName')}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#4B6882] mb-1">
                        Business Permit Number*
                      </label>
                      <input
                        type="text"
                        value={businessPermitNumber}
                        onBlur={() => markTouched('businessPermitNumber')}
                        onChange={(e) =>
                          setBusinessPermitNumber(e.target.value)
                        }
                        placeholder="BP-2026-DGL-001"
                        className={`w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                          showFieldError('businessPermitNumber')
                            ? 'border-red-400 focus:ring-red-400 bg-red-50/40'
                            : 'border-[#BDDDF4] focus:ring-[#0284C7]'
                        }`}
                      />
                      {showFieldError('businessPermitNumber') && (
                        <p className="text-[11px] text-red-600 font-medium mt-1">
                          {showFieldError('businessPermitNumber')}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#4B6882] mb-1">
                        Store Category (Managed by Admin)
                      </label>
                      <select
                        value={storeCategory}
                        onChange={(e) => setStoreCategory(e.target.value)}
                        className="w-full rounded-xl border border-[#BDDDF4] bg-white px-3 py-2.5 text-sm font-medium text-[#0F2438] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                      >
                        {availableStoreCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {isMapRole && (
                  <div>
                    <label className="block text-xs font-semibold text-[#4B6882] mb-1">
                      Referral Code (Optional)
                    </label>
                    <input
                      type="text"
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value)}
                      placeholder="e.g., JohnPabili"
                      className="w-full rounded-xl border border-[#BDDDF4] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    />
                    <p className="text-[11px] text-[#4B6882] mt-1">
                      May kaibigan bang nag-refer? Ilagay ang referral code niya para makatanggap siya ng +0.25 Referral Points (kapag new register lang).
                    </p>
                  </div>
                )}

                {isMapRole ? (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-[#4B6882] mb-1">
                        {selectedRegRole === DashboardRole.RIDER
                          ? 'Rider Base Address in Dingalan (Street, Brgy)'
                          : 'Full Address in Dingalan (House/Shop, Street, Brgy)'}
                      </label>
                      <textarea
                        rows={2}
                        value={fullAddress}
                        onBlur={() => markTouched('fullAddress')}
                        onChange={(e) => setFullAddress(e.target.value)}
                        placeholder="Purok 2, Brgy. Poblacion, Dingalan, Aurora"
                        className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                          showFieldError('fullAddress')
                            ? 'border-red-400 focus:ring-red-400 bg-red-50/40'
                            : 'border-[#BDDDF4] focus:ring-[#0284C7]'
                        }`}
                      />
                      {showFieldError('fullAddress') && (
                        <p className="text-[11px] text-red-600 font-medium mt-1">
                          {showFieldError('fullAddress')}
                        </p>
                      )}
                    </div>
                    <DingalanMapPinPicker
                      pinnedLat={pinLat}
                      pinnedLng={pinLng}
                      barangays={barangays}
                      pinLabel={
                        selectedRegRole === DashboardRole.MERCHANT
                          ? 'Shop Location'
                          : selectedRegRole === DashboardRole.RIDER
                          ? 'Rider Base Location'
                          : 'House Location'
                      }
                      onPinChanged={(lat, lng, nearestBrgy, inside) => {
                        setPinLat(lat);
                        setPinLng(lng);
                        setBarangay(nearestBrgy);
                        setInsideDingalan(inside);
                        markTouched('pin');
                      }}
                    />
                    {showFieldError('pin') && (
                      <p className="text-[11px] text-red-600 font-medium">
                        {showFieldError('pin')}
                      </p>
                    )}
                    {selectedRegRole === DashboardRole.RIDER && (
                      <div className="bg-[#D9EEFC] text-[#0C3654] rounded-xl p-3 text-xs">
                        Gagamitin ang iyong pinned base location para sa accurate distance pricing at nearest-rider dispatch sa Dingalan.
                      </div>
                    )}
                  </>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-13 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {selectedRegRole === DashboardRole.CUSTOMER
                    ? 'Continue with Google & Create Account'
                    : `Continue with Google & Submit ${DASHBOARD_ROLE_META[selectedRegRole].label}`}
                </button>
              </form>
            )
          ) : (
            <div className="space-y-3.5">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F2438]">
                  Log In sa Pabili Po
                </h2>
                <p className="text-xs text-[#4B6882] mt-0.5">
                  Mag-sign in gamit ang iyong verified Google Account para mabuksan ang iyong Customer, Merchant, Rider, o Admin dashboard.
                </p>
              </div>

              {isAdminSignedIn && (
                <div className="bg-[#E0F2FE] text-[#082F49] rounded-xl p-2.5 flex items-center gap-2 text-xs font-semibold">
                  <ShieldCheck className="w-4.5 h-4.5 text-[#0284C7] shrink-0" />
                  <span>
                    Admin Google Account detected — automatic Admin Dashboard access.
                  </span>
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleLoginClick}
                className="w-full h-13 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4.5 h-4.5 animate-spin" />
                ) : (
                  <LogIn className="w-4.5 h-4.5" />
                )}
                Sign in with Google
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Location & Personal Info Consent Prompt BEFORE Registration Form */}
      {pendingConsentRole && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-xl space-y-3">
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-full bg-[#E0F2FE] flex items-center justify-center mb-2">
                <ShieldCheck className="w-7 h-7 text-[#0284C7]" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#0F2438]">
                Pahintulot sa Location at Personal Info
              </h3>
            </div>
            <p className="text-sm font-semibold text-[#0F2438]">
              Bago mag-register bilang{' '}
              {DASHBOARD_ROLE_META[pendingConsentRole].label}, payag ka ba na gamitin ng Pabili Po system ang iyong Location at Personal Information?
            </p>
            <div className="bg-[#E0F2FE]/60 rounded-xl p-3 space-y-1.5 text-xs text-[#082F49]">
              <p>
                • <strong>Personal Information:</strong> Pangalan, Email, Cellphone Number, at Address para sa safety verification.
              </p>
              <p>
                • <strong>Location / GPS Pin:</strong> Para i-check na nasa Dingalan, Aurora ka at para sa live delivery tracking.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setPendingConsentRole(null);
                  setSelectedRegRole(null);
                  setConsentDeclinedNotice(true);
                }}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-[#4B6882] hover:bg-[#E6F3FD] cursor-pointer"
              >
                Hindi Pumapayag
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedRegRole(pendingConsentRole);
                  setPendingConsentRole(null);
                  setConsentDeclinedNotice(false);
                  setAttemptedSubmit(false);
                  setTouched({});
                  setErrorMessage(null);
                }}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-[#0284C7] text-white hover:bg-[#0369A1] cursor-pointer"
              >
                Oo, Pumapayag Ako
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LandingRoleSelectorButton({
  role,
  icon,
  hint,
  onClick,
}: {
  role: DashboardRole;
  icon: React.ReactNode;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl border border-[#BDDDF4] bg-[#E0F2FE]/45 hover:bg-[#E0F2FE] p-2.5 flex flex-col items-center text-center transition-colors cursor-pointer"
    >
      <div className="w-9 h-9 rounded-full bg-[#0284C7] flex items-center justify-center mb-1.5">
        {icon}
      </div>
      <span className="text-xs font-bold text-[#0F2438]">
        {DASHBOARD_ROLE_META[role].label}
      </span>
      <span className="text-[11px] font-medium text-[#4B6882] leading-tight mt-0.5">
        {hint}
      </span>
    </button>
  );
}

function RolePreviewPill({
  icon,
  title,
  subtitle,
  statusDot,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  statusDot?: 'online' | 'offline';
}) {
  return (
    <div className="bg-white rounded-[18px] p-3 border border-[#BDDDF4]/60 shadow-xs flex flex-col items-center text-center">
      <div className="w-9 h-9 rounded-full bg-[#E0F2FE] flex items-center justify-center mb-1.5">
        {icon}
      </div>
      <span className="text-xs font-bold text-[#0F2438] leading-tight">
        {title}
      </span>
      <span
        className={`text-[11px] font-semibold tabular-nums leading-tight mt-0.5 inline-flex items-center gap-1 ${
          statusDot === 'online'
            ? 'text-emerald-700'
            : statusDot === 'offline'
            ? 'text-[#4B6882]'
            : 'text-[#0284C7]'
        }`}
      >
        {statusDot && (
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              statusDot === 'online' ? 'bg-emerald-500' : 'bg-slate-400'
            }`}
          />
        )}
        {subtitle}
      </span>
    </div>
  );
}
