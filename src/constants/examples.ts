import type { Label } from "./labels";

/** Only fills the text box. Each one is analysed live like any other message. */
export const EXAMPLES: { name: Label; text: string }[] = [
  {
    name: ["বিকাশের নামে মেসেজ", "bKash message"],
    text: "আপনার বিকাশ একাউন্ট বন্ধ হয়ে যাবে। এখনই OTP দিন: bkash-verify.example",
  },
  { name: ["ওটিপি", "OTP notice"], text: "Your OTP is 482913. Do not share it with anyone." },
  {
    name: ["পাসপোর্ট (Banglish)", "Passport (Banglish)"],
    text: "Apnar passport abedone bhul ache. Songshodhon korun: passport-gov-bd.example",
  },
];
