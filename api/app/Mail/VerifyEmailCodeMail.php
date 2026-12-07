<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class VerifyEmailCodeMail extends Mailable implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(public readonly string $name, public readonly string $code) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Your BahAI verification code');
    }

    public function content(): Content
    {
        return new Content(html: 'mail.verify-email', text: 'mail.verify-email-text');
    }
}
