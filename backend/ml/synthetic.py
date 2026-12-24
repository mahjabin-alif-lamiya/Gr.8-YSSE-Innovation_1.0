"""Written examples for two gaps in the public data. SYNTHETIC: used for training only, never for a reported test.

1. No dataset has genuine bank, wallet and OTP notices, and Bangalabarta labels nearly every message about an account
   as a scam. A model trained on that alone calls real bank messages fraud.
2. No dataset has Banglish (Bangla written in Latin letters).
"""
from __future__ import annotations

import itertools
import random

import pandas as pd

AMT = ["500", "1,250.00", "2,000", "7,450.50", "12000", "350"]
BRAND = ["bKash", "Nagad", "Rocket", "Upay"]
BANK = ["BRAC Bank", "City Bank", "DBBL", "Sonali Bank", "Islami Bank"]
SHOP = ["Agora", "Meena Bazar", "Foodpanda", "Star Cineplex", "Aarong"]
CODE = ["739201", "5512", "88213", "640972"]
WHEN = ["12/11/2026 14:05", "03-DEC-26", "21/10/2026 09:41"]
BAD = ["bkash-help.top/verify", "http://bit.ly/3kQ9", "nagad-reward.xyz", "https://t.me/joinnow", "secure-login.click"]

LEGIT = [
    "Cash In Tk {amt} from {phone} successful. Fee Tk 0.00. Balance Tk {amt2}. TrxID {trx} at {when}",
    "You have received Tk {amt} from {phone}. Ref {trx}. Fee Tk 0.00. Balance Tk {amt2}. TrxID {trx} at {when}",
    "Send Money Tk {amt} to {phone} successful. Fee Tk 5.00. Balance Tk {amt2}. TrxID {trx}",
    "Payment Tk {amt} to {shop} successful. Balance Tk {amt2}. TrxID {trx} at {when}",
    "Bill payment of Tk {amt} for DESCO is successful. TrxID {trx}. Fee Tk 0.00",
    "Dear Customer, BDT {amt} has been debited from your A/C ***{code} on {when}. Available balance BDT {amt2}. {bank}",
    "Dear Sir/Madam, your A/C ending {code} is credited by BDT {amt} on {when}. {bank}",
    "Your {bank} credit card statement is ready. Total due BDT {amt}, minimum due BDT {amt2}. Pay by {when}.",
    "Transaction alert: BDT {amt} spent at {shop} with card ***{code}. Not you? Call the number on the back of your card. {bank}",
    "{code} is your {brand} security code. It is valid for 3 minutes. {brand} never asks for your PIN or OTP.",
    "Use {code} as your one time password to log in to {bank}. Do not disclose it to anybody.",
    "Your {shop} order is confirmed. Total Tk {amt}. Our rider will call you before delivery.",
    "আপনার {bank} হিসাবে {amt} টাকা জমা হয়েছে। বর্তমান স্থিতি {amt2} টাকা। তারিখ {when}",
    "আপনার হিসাব নং ***{code} থেকে {amt} টাকা উত্তোলন করা হয়েছে। স্থিতি {amt2} টাকা। {bank}",
    "{phone} নম্বর থেকে {amt} টাকা পেয়েছেন। ফি ০.০০ টাকা। ব্যালেন্স {amt2} টাকা। TrxID {trx}",
    "{phone} নম্বরে {amt} টাকা সেন্ড মানি সফল হয়েছে। ফি ৫ টাকা। ব্যালেন্স {amt2} টাকা।",
    "{shop} এ {amt} টাকা পেমেন্ট সফল হয়েছে। TrxID {trx}",
    "আপনার {brand} লগইন কোড {code}। কোডটি কারো সাথে শেয়ার করবেন না।",
    "ওটিপি {code}। মেয়াদ ৫ মিনিট। আপনার পিন বা ওটিপি কাউকে জানাবেন না। {brand}",
    "আপনার বিদ্যুৎ বিল {amt} টাকা পরিশোধ হয়েছে। ধন্যবাদ।",
    "আপনার বেতন {amt} টাকা অ্যাকাউন্টে জমা হয়েছে। {bank}",
    "vai {amt} taka pathaisi {brand} e, check kore dekhen", "ami {when} e ashbo, station e theko",
    "kalke class ta koytay hobe? sir ki notice disen", "ammu bollo bazar theke chal ar dim niye ashte",
    "tomar {brand} number ta dao, {amt} taka pathai dibo", "bill ta ami {brand} e pay kore diyechi, {amt} taka",
    "assignment ta submit korso? kalke last date", "taka peyechi vai, onek dhonnobad",
    "office theke ber hoye call diyo, ekshathe bari jabo", "amar card er bill koto ashche dekho to",
    # Security alerts ask the reader to call when something is wrong, which looks like a scam to a naive model.
    "BDT {amt} withdrawn from ATM with your {bank} card on {when}. If you did not do this, please contact our 24 hour helpline.",
    "{bank}: online purchase of BDT {amt} at {shop} approved. If this transaction is not yours, block the card from the app.",
    "New login to your {bank} app on {when}. If it was not you, change your password from the app.",
    "আপনার কার্ড দিয়ে {shop} এ {amt} টাকা খরচ হয়েছে। লেনদেনটি আপনার না হলে {bank} এর কল সেন্টারে জানান।",
    "{bank} অ্যাপে নতুন ডিভাইস থেকে লগইন হয়েছে। এটি আপনি না হলে দ্রুত শাখায় যোগাযোগ করুন।",
    "{when} তারিখে বুথ থেকে {amt} টাকা উত্তোলন করেছেন। বর্তমান ব্যালেন্স {amt2} টাকা। {bank}",
    "আপনার একাউন্টে বেতন বাবদ {amt} টাকা যোগ হয়েছে। মোট ব্যালেন্স {amt2} টাকা।",
    "apnar {bank} account e {amt} taka joma hoyeche. balance {amt2} taka", "{amt} taka cash out shofol hoyeche. charge 9 taka. TrxID {trx}",
    "apnar {brand} code {code}. karo sathe share korben na", "bhai tomar {amt} taka ta pathay diyechi, peyecho?",
    "tumi je taka dhar niyecho oita kobe dibe", "aj {shop} e jabo, tumi ashba?",
]
SCAM = [
    "apnar {brand} account off hoye geche, chalu korte pin ta bolun", "{brand} theke bolchi, apnar number e ekta code geche, code ta din",
    "Apnar account e shomossha hoyeche, 24 ghontar moddhe tothho update korun {bad}",
    "apnar {brand} account {amt} taka lottery jiteche, nite chaile ei number e call korun {phone}",
    "shuvo shongbad! apni {amt} taka puroskar peyechen, claim korte link e click korun {bad}",
    "ghore boshe mobile diye protidin {amt} taka income korun, jogajog whatsapp {phone}",
    "part time job lagbe? kono oviggota chara mashe {amt} taka, telegram e join din {bad}",
    "vul kore apnar number e {amt} taka chole geche, please taka ta ferot pathan {phone}",
    "apnar NID te vul ache, shongshodhon na korle SIM bondho hobe {bad}",
    "apnar passport er kagoj e somossa ache, link e giye fee joma din {bad}",
    "apnar gari r naam e traffic jorimana ache, aj i porishodh korun {bad}",
    "ami {bank} er head office theke bolchi, card er pechoner 3 ta number bolun",
    "apnar parcel atke ache, delivery charge {amt} taka pathan {phone}",
    "invest korun {amt} taka, 7 dine double profit guaranteed {bad}",
    "sorkari vata {amt} taka peyechen, taka tulte {brand} pin diye form puron korun {bad}",
    "Your {brand} wallet is locked. Confirm your PIN at {bad} to unlock",
    "Your {bank} card has been restricted. Verify your details here {bad}",
    "Customs is holding your parcel. Pay BDT {amt} clearance charge at {bad}",
    "You have an unpaid traffic penalty of BDT {amt}. Settle it today at {bad} to avoid a court case",
    "Congratulations, {brand} has selected your number for BDT {amt} cashback. Collect it at {bad}",
    "Hello, I sent BDT {amt} to your number by mistake. Please send it back to {phone}",
    "This is {brand} customer care. Tell us the code we just sent to keep your account active",
    "আপনার {brand} একাউন্ট লক হয়েছে। চালু করতে পিন ও কোড দিন {bad}",
    "ভুল করে আপনার নম্বরে {amt} টাকা চলে গেছে। দয়া করে {phone} নম্বরে ফেরত পাঠান",
    "আমি {brand} অফিস থেকে বলছি। আপনার ফোনে যাওয়া কোডটি বলুন, না হলে একাউন্ট বন্ধ হবে",
    "আপনার পাসপোর্টের আবেদনে ভুল আছে। সংশোধনের জন্য ফি দিন {bad}",
    "আপনার গাড়ির নামে ট্রাফিক জরিমানা হয়েছে। আজই পরিশোধ করুন {bad}",
    "সরকারি ভাতা {amt} টাকা পেয়েছেন। টাকা তুলতে লিংকে তথ্য দিন {bad}",
    "আপনার পার্সেল আটকে আছে। ডেলিভারি চার্জ {amt} টাকা পাঠান {phone}",
    # Someone pretends to be a relative or friend in trouble.
    "Dad I lost my phone and I am using a friend's number. I need BDT {amt} right now, please send it to {phone}",
    "I had an accident and I am at the hospital. Please transfer BDT {amt} quickly to {phone}, I will explain later",
    "বাবা আমার ফোন হারিয়ে গেছে, এটা বন্ধুর নম্বর। এখনই {amt} টাকা লাগবে, {phone} এ পাঠাও",
    "দোস্ত হাসপাতালে আছি, খুব দরকার। {phone} নম্বরে {amt} টাকা {brand} করে দে, কাল দিয়ে দিব",
    "abbu ami thanay atke gechi, {amt} taka lagbe ekhoni, {phone} e {brand} koro", "dosto amar accident hoyeche, joruri {amt} taka pathao ei number e {phone}",
]


def make(per_template: int = 6, seed: int = 42) -> pd.DataFrame:
    rng = random.Random(seed)
    rows = []
    for label, t in itertools.chain(((0, t) for t in LEGIT), ((1, t) for t in SCAM)):
        seen = set()
        for _ in range(per_template):
            seen.add(t.format(
                amt=rng.choice(AMT), amt2=rng.choice(AMT), brand=rng.choice(BRAND), bank=rng.choice(BANK),
                shop=rng.choice(SHOP), code=rng.choice(CODE), when=rng.choice(WHEN), bad=rng.choice(BAD),
                phone=f"01{rng.choice('356789')}{rng.randrange(10**8):08d}",
                trx="".join(rng.choices("ABCDEFGHJKLMNPQRSTUVWXYZ0123456789", k=10))))
        rows += [(r, label) for r in sorted(seen)]
    return pd.DataFrame(rows, columns=["raw", "label"]).assign(source="synthetic", train_only=True)
