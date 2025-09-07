export type SpamLabel = "not_spam" | "suspicious" | "spam"

export interface SpamAnalysis {
  score: number // 0-100
  label: SpamLabel
  reasons: string[]
}

const KEYWORDS = [
  "lottery",
  "winner",
  "win",
  "prize",
  "jackpot",
  "congratulations",
  "claim now",
  "urgent action required",
  "verify your account",
  "account suspended",
  "password reset",
  "limited time",
  "wire transfer",
  "gift card",
  "bitcoin",
  "crypto",
  "investment",
  "inheritance",
  "nigerian prince",
  "free money",
  "no risk",
  "confidential",
  "otp",
  "one-time password",
  "click here",
  "act now",
  "immediately",
  "login to continue",
]

const SUSPICIOUS_TLDS = [".ru", ".cn", ".tk", ".top", ".work", ".loan", ".gq", ".ml", ".xyz"]
const URL_REGEX = /(https?:\/\/[^\s)>"']+)/gi

function scoreKeywords(text: string, reasons: string[]) {
  let s = 0
  const lower = text.toLowerCase()
  for (const k of KEYWORDS) {
    if (lower.includes(k)) {
      s += 6
      reasons.push(`Contains keyword: "${k}"`)
    }
  }
  return s
}

function scoreUrls(text: string, reasons: string[]) {
  let s = 0
  const urls = text.match(URL_REGEX) || []
  for (const url of urls) {
    try {
      const u = new URL(url)
      if (SUSPICIOUS_TLDS.some((tld) => u.hostname.endsWith(tld))) {
        s += 15
        reasons.push(`Suspicious TLD: ${u.hostname}`)
      }
      if (u.hostname.split(".").length > 4) {
        s += 5
        reasons.push(`Very long subdomain: ${u.hostname}`)
      }
    } catch {
      // ignore
    }
  }
  if (urls.length > 3) {
    s += 5
    reasons.push("Many external links")
  }
  return s
}

function scoreStyle(text: string, reasons: string[]) {
  let s = 0
  const exclamations = (text.match(/!/g) || []).length
  if (exclamations >= 3) {
    s += 5
    reasons.push("Excessive exclamation marks")
  }
  const upperRatio = text.replace(/[^A-Z]/g, "").length / Math.max(1, text.length)
  if (upperRatio > 0.25 && text.length > 40) {
    s += 6
    reasons.push("Unusual ALL CAPS usage")
  }
  if (text.length < 30) {
    s += 3
    reasons.push("Very short body")
  }
  return s
}

function scoreSender(sender: string, subject: string, reasons: string[]) {
  let s = 0
  const lowerSender = sender.toLowerCase()
  if (lowerSender.includes("no-reply") && /urgent|verify|action/i.test(subject)) {
    s += 6
    reasons.push("No-reply + urgent subject")
  }
  if (/@gmail\.com\./i.test(sender) || /@outlook\.com\./i.test(sender)) {
    s += 10
    reasons.push("Malformed sender domain")
  }
  return s
}

export function analyzeSpam(input: { from: string; subject?: string; body: string }): SpamAnalysis {
  const reasons: string[] = []
  let score = 0
  const full = `${input.subject || ""} ${input.body}`

  score += scoreKeywords(full, reasons)
  score += scoreUrls(input.body, reasons)
  score += scoreStyle(input.body, reasons)
  score += scoreSender(input.from, input.subject || "", reasons)

  score = Math.max(0, Math.min(100, score))
  let label: SpamLabel = "not_spam"
  if (score >= 35) label = "spam"
  else if (score >= 18) label = "suspicious"

  return { score, label, reasons }
}
