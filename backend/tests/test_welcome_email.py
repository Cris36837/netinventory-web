import os
import unittest
from unittest.mock import MagicMock, patch

from app.welcome_email import EmailConfigurationError, send_welcome_email


class WelcomeEmailTests(unittest.TestCase):
    @patch.dict(
        os.environ,
        {
            "SMTP_HOST": "smtp.example.test",
            "SMTP_PORT": "587",
            "SMTP_USERNAME": "mailer",
            "SMTP_PASSWORD": "test-password",
            "SMTP_FROM_EMAIL": "NetInventory <no-reply@example.test>",
            "SMTP_STARTTLS": "true",
        },
        clear=True,
    )
    @patch("app.welcome_email.smtplib.SMTP")
    def test_sends_welcome_message_over_starttls(self, smtp_factory):
        smtp = MagicMock()
        smtp_factory.return_value.__enter__.return_value = smtp
        smtp.send_message.return_value = {}

        send_welcome_email("Usuario de prueba", "user@example.test")

        smtp_factory.assert_called_once_with("smtp.example.test", 587, timeout=10.0)
        smtp.starttls.assert_called_once_with()
        smtp.login.assert_called_once_with("mailer", "test-password")
        message = smtp.send_message.call_args.args[0]
        self.assertEqual(message["To"], "user@example.test")
        self.assertEqual(message["Subject"], "Te damos la bienvenida a NetInventory Web")
        self.assertIn("Usuario de prueba", message.get_content())

    @patch.dict(os.environ, {}, clear=True)
    def test_requires_smtp_host_and_sender(self):
        with self.assertRaises(EmailConfigurationError):
            send_welcome_email("Usuario de prueba", "user@example.test")


if __name__ == "__main__":
    unittest.main()
