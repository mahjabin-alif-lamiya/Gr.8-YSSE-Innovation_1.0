import type { Verdict } from "@/schemas/api";

/** [Bangla, English] */
export type Label = readonly [string, string];

export const VERDICT: Record<Verdict, { name: Label; meaning: Label }> = {
  high_risk: {
    name: ["উচ্চ ঝুঁকি", "High risk"],
    meaning: ["এই বার্তায় প্রতারণার জোরালো লক্ষণ আছে।", "This message shows strong signs of a scam."],
  },
  suspicious: {
    name: ["সন্দেহজনক", "Suspicious"],
    meaning: ["কিছু লক্ষণ প্রতারণার সঙ্গে মেলে। সাবধানে এগোন।", "Some signs match known scams. Be careful."],
  },
  needs_review: {
    name: ["যাচাই দরকার", "Needs review"],
    meaning: [
      "আমরা নিশ্চিত হতে পারিনি। যাচাই না করা পর্যন্ত কিছু করবেন না।",
      "We could not decide with confidence. Do nothing until you have checked.",
    ],
  },
  low_risk: {
    name: ["কম ঝুঁকি", "Low risk"],
    meaning: ["প্রতারণার তেমন লক্ষণ পাওয়া যায়নি। তবে এটি নিরাপত্তার নিশ্চয়তা নয়।", "Few scam signs were found. This is not a guarantee of safety."],
  },
};

export const ADVICE: Record<string, Label> = {
  NEVER_SHARE_OTP: ["ওটিপি, পিন বা পাসওয়ার্ড কাউকে দেবেন না।", "Never give anyone your OTP, PIN or password."],
  DO_NOT_OPEN_LINK: ["লিংকটি খুলবেন না।", "Do not open the link."],
  DO_NOT_SEND_MONEY: ["টাকা পাঠাবেন না।", "Do not send money."],
  CALL_OFFICIAL_NUMBER: [
    "মেসেজের নম্বরে নয়, শুধু প্রতিষ্ঠানের অ্যাপ বা কার্ডে লেখা নম্বরে যোগাযোগ করুন।",
    "Use only the number in the official app or on your card, not the one in the message.",
  ],
  STAY_CAREFUL: ["তবু ওটিপি বা পিন কাউকে দেবেন না।", "Even so, never give anyone your OTP or PIN."],
};

export const REASON: Record<string, Label> = {
  OTP_REQUEST: ["ওটিপি, পিন বা পাসওয়ার্ড চাইছে", "Asks for an OTP, PIN or password"],
  OTP_WARNING: ["কোড কাউকে না দিতে বলছে, আসল বার্তা এমনই হয়", "Tells you not to share the code, as real notices do"],
  ACCOUNT_THREAT: ["অ্যাকাউন্ট বন্ধের ভয় দেখাচ্ছে", "Threatens to close an account"],
  URGENCY: ["তাড়াহুড়ো করাচ্ছে", "Pushes you to hurry"],
  PRIZE_LURE: ["পুরস্কার বা লটারির লোভ দেখাচ্ছে", "Promises a prize or lottery win"],
  JOB_LURE: ["সহজ আয় বা চাকরির লোভ দেখাচ্ছে", "Promises easy income or a job"],
  PAYMENT_REQUEST: ["টাকা বা ফি চাইছে", "Asks for money or a fee"],
  MOVE_TO_CHAT: ["টেলিগ্রাম বা হোয়াটসঅ্যাপে নিতে চাইছে", "Wants to move you to Telegram or WhatsApp"],
  NO_REQUEST_FOUND: ["কোনো লিংক, নম্বর বা দাবি নেই, শুধু শব্দগুলো সন্দেহজনক", "No link, number or request, only risky wording"],
  KNOWN_BAD_LINK: ["লিংকটি ক্ষতিকর লিংকের তালিকায় আছে", "The link is on the threat list"],
  CONFIRMED_CAMPAIGN: ["একই লেখার বার্তা আগেই প্রতারণা বলে প্রমাণিত", "The same message was already confirmed as a scam"],
  GOV_BD_OUTSIDE_GOV: ["সরকারি ঠিকানার মতো দেখায়, কিন্তু gov.bd নয়", "Looks like a government address but is not gov.bd"],
  GOV_CLAIM_MISMATCH: ["সরকারি সেবার কথা বলছে, কিন্তু লিংকটি সরকারি নয়", "Mentions a government service, but the link is not official"],
  LOOKALIKE_CHARACTERS: ["ঠিকানায় দেখতে এক রকম নকল অক্ষর আছে", "The address uses lookalike letters"],
  BRAND_IN_ADDRESS: ["পরিচিত নাম আছে, কিন্তু ঠিকানাটি তাদের নয়", "Uses a known name, but the address is not theirs"],
  LOOKALIKE_BRAND: ["ঠিকানাটি পরিচিত নামের কাছাকাছি বানানের", "The address is a near-copy of a known name"],
  SENDER_DOMAIN_MISMATCH: ["বার্তায় এক প্রতিষ্ঠান, লিংক অন্য জায়গার", "Names one organisation but links elsewhere"],
  OFFICIAL_DOMAIN: ["লিংকটি প্রতিষ্ঠানের আসল ঠিকানার", "The link is on an official address"],
  IP_ADDRESS_LINK: ["লিংকে নামের বদলে শুধু সংখ্যা", "The link is a bare number address"],
  DISGUISED_ADDRESS: ["@ চিহ্নের আগে অন্য নাম দেখিয়ে আসল ঠিকানা লুকানো", "Shows another name before the @ to hide the real address"],
  SHORTENED_LINK: ["ছোট লিংক, আসল গন্তব্য লুকানো", "A short link that hides where it goes"],
  FREE_HOSTING: ["যে কেউ খুলতে পারে এমন ফ্রি সাইটে রাখা", "Hosted on a free site that anyone can use"],
  RISKY_ENDING: ["ঠিকানার শেষাংশ প্রতারণায় বেশি ব্যবহৃত হয়", "The address ending is often used for abuse"],
  SENSITIVE_PATH: ["লিংকে login বা verify-এর মতো শব্দ আছে", "The link contains words such as login or verify"],
  WORDING: ["শব্দের ধরন", "Wording"],
  SIMILAR_TO_KNOWN_SCAM: ["পরিচিত প্রতারণার বার্তার সঙ্গে মিল আছে", "Close to a known scam message"],
  LINK_FEATURE: ["ঠিকানার গঠন", "Shape of the address"],
  TOO_SHORT: ["বার্তাটি এত ছোট যে বিচার করা যায় না", "Too short to judge"],
  UNUSUAL_INPUT: ["সাধারণ বার্তার চেয়ে আলাদা", "Unlike normal messages"],
};

/** What the link model looked at. Keys match LINK_FEATURES in backend/app/features.py. */
export const FEATURE: Record<string, Label> = {
  domain_len: ["নামের দৈর্ঘ্য", "length of the name"],
  longest_token: ["লম্বা একটানা শব্দ", "a long unbroken word"],
  hyphen_count: ["হাইফেনের সংখ্যা", "number of hyphens"],
  digit_count: ["সংখ্যার পরিমাণ", "number of digits"],
  digit_ratio: ["সংখ্যার অনুপাত", "share of digits"],
  name_entropy: ["নামটি কতটা এলোমেলো", "how random the name looks"],
  vowel_ratio: ["নামটি উচ্চারণ করা যায় কি না", "how pronounceable the name is"],
  max_consonant_run: ["পরপর অনেক ব্যঞ্জনবর্ণ", "a long run of consonants"],
  distinct_char_ratio: ["অক্ষরের বৈচিত্র্য", "variety of characters"],
  suffix_len: ["শেষাংশের দৈর্ঘ্য", "length of the ending"],
  suffix_risky: ["প্রতারণায় বেশি ব্যবহৃত শেষাংশ কি না", "whether the ending is often abused"],
  suffix_common: ["শেষাংশটি প্রচলিত কি না", "whether the ending is common"],
  is_ip: ["শুধু সংখ্যার ঠিকানা", "a bare number address"],
  non_ascii: ["ইংরেজির বাইরের অক্ষর", "non-Latin letters"],
  brand_in_host: ["ঠিকানায় পরিচিত নাম", "a known name in the address"],
  sensitive_word: ["login বা verify-এর মতো শব্দ", "words such as login or verify"],
};

export const DETECTOR: Record<string, Label> = {
  rules: ["নিয়ম", "Rules"],
  text_model: ["লেখার মডেল", "Text model"],
  link_model: ["লিংকের মডেল", "Link model"],
  similarity: ["পরিচিত প্রতারণার সঙ্গে মিল", "Match with known scams"],
  anomaly: ["অস্বাভাবিকতা", "Unusual input"],
  threat_feed: ["ক্ষতিকর লিংকের তালিকা", "Threat list"],
};

export const STATUS: Record<string, Label> = {
  unavailable: ["চালু নেই", "Not available"],
  error: ["ব্যর্থ হয়েছে", "Failed"],
  not_applicable: ["প্রযোজ্য নয়", "Not needed"],
};

export const STRENGTH: Record<string, Label> = {
  strong: ["জোরালো", "Strong"],
  medium: ["মাঝারি", "Medium"],
  weak: ["হালকা", "Weak"],
};

export const SCAM_TYPE: Record<string, Label> = {
  account_block: ["অ্যাকাউন্ট বন্ধের ভয়", "Account threat"],
  prize: ["পুরস্কার", "Prize"],
  job: ["চাকরি বা আয়", "Job or income"],
  government_service: ["সরকারি সেবা", "Government service"],
  delivery: ["পার্সেল", "Delivery"],
  investment: ["বিনিয়োগ", "Investment"],
  other: ["অন্যান্য", "Other"],
};

export const REPORT: Record<string, Label> = {
  scam: ["এটি প্রতারণা", "This is a scam"],
  false_alarm: ["এটি আসল বার্তা, ভুল সতর্কতা দেখিয়েছে", "This is genuine, the warning is wrong"],
  missed_scam: ["এটি প্রতারণা, কিন্তু ধরতে পারেনি", "This is a scam, but it was missed"],
  other: ["অন্যান্য", "Other"],
};

export const ERROR: Record<string, Label> = {
  OFFLINE: ["ইন্টারনেট সংযোগ নেই। আবার চেষ্টা করুন।", "No connection. Try again."],
  BACKEND_DOWN: ["বিশ্লেষণ সেবা এখন বন্ধ আছে। একটু পরে চেষ্টা করুন।", "The analysis service is not running. Try again shortly."],
  MODELS_UNAVAILABLE: ["মডেল চালু নেই, তাই ফল দেওয়া যাচ্ছে না।", "The detection models are not available, so there is no result."],
  DATABASE_UNAVAILABLE: ["ডাটাবেসে সমস্যা হচ্ছে। একটু পরে চেষ্টা করুন।", "The database is not available. Try again shortly."],
  RATE_LIMITED: ["অনেকবার চেষ্টা হয়েছে। এক মিনিট পরে আবার করুন।", "Too many tries. Wait one minute."],
  TOO_MANY_LINKS: ["একবারে সর্বোচ্চ ১০টি লিংক দিন।", "Send at most 10 links at a time."],
  INVALID_INPUT: ["শব্দ আছে এমন বার্তা বা লিংক দিন, সর্বোচ্চ ৫,০০০ অক্ষর।", "Enter a message or link that contains words, up to 5,000 characters."],
  WRONG_LOGIN: ["ইমেইল বা পাসওয়ার্ড ভুল।", "The email or password is wrong."],
  LOGIN_REQUIRED: ["আবার লগইন করুন।", "Sign in again."],
  NOT_FOUND: ["এটি আর নেই বা মেয়াদ শেষ।", "This no longer exists or has expired."],
  CONSENT_REQUIRED: ["সহায়ক ব্যবহার করতে সম্মতি দিন।", "Consent is required to use the assistant."],
  ASSISTANT_UNAVAILABLE: ["সহায়কটি এখন চালু নেই।", "The assistant is not available right now."],
  ASSISTANT_BUSY: ["সহায়কটি ব্যস্ত। একটু পরে চেষ্টা করুন।", "The assistant is busy. Try again shortly."],
  ASSISTANT_TIMEOUT: ["সহায়ক সময়মতো উত্তর দেয়নি।", "The assistant did not respond in time."],
  ASSISTANT_FAILED: ["সহায়ক উত্তর দিতে পারেনি।", "The assistant could not answer."],
  WEAK_PASSWORD: ["আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।", "Use a stronger password."],
  EMAIL_TAKEN: ["এই ইমেইল দিয়ে আগে অ্যাকাউন্ট তৈরি হয়েছে।", "An account with this email already exists."],
  ERROR: ["কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।", "Something went wrong. Try again."],
};
