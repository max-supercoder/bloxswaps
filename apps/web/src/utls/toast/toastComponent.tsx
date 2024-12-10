import React from 'react'

export default function ToastComponent({ heading, description }: { heading: string, description?: string }) {
  return (
    <div>
      <p>{heading} </p>
      {description && < p > {description} </p>}
    </div>
  )
}
