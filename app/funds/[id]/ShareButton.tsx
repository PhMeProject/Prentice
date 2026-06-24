'use client'

import { useState } from 'react'

export default function ShareButton() {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(window.location.href)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <button
      onClick={handleCopy}
      className="text-sm text-gray-500 hover:text-gray-900 transition-colors"
    >
      {copied ? 'Copied!' : 'Share portfolio →'}
    </button>
  )
}
