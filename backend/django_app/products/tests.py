from io import BytesIO
from unittest.mock import patch

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ImproperlyConfigured
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, TestCase, override_settings
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APIClient, APIRequestFactory

from artisans.models import ArtisanProfile
from config.settings import resolve_media_storage
from .models import Product, ProductImage
from .serializers import ProductImageSerializer

User = get_user_model()


def _make_test_png_bytes():
    buffer = BytesIO()
    Image.new("RGB", (10, 10), color=(200, 120, 80)).save(buffer, format="PNG")
    return buffer.getvalue()


class MediaStorageConfigurationTests(SimpleTestCase):
    def test_development_without_credentials_uses_filesystem_storage(self):
        backend, config = resolve_media_storage(debug=True, env={})
        self.assertEqual(backend, "django.core.files.storage.FileSystemStorage")
        self.assertIsNone(config)

    def test_production_with_complete_triad_uses_cloudinary_storage(self):
        env = {
            "CLOUDINARY_CLOUD_NAME": "demo-cloud",
            "CLOUDINARY_API_KEY": "demo-key",
            "CLOUDINARY_API_SECRET": "demo-secret",
        }
        backend, config = resolve_media_storage(debug=False, env=env)
        self.assertEqual(backend, "cloudinary_storage.storage.MediaCloudinaryStorage")
        self.assertEqual(
            config,
            {
                "CLOUD_NAME": "demo-cloud",
                "API_KEY": "demo-key",
                "API_SECRET": "demo-secret",
                "SECURE": True,
            },
        )

    def test_production_with_cloudinary_url_uses_cloudinary_storage(self):
        env = {"CLOUDINARY_URL": "cloudinary://key:secret@demo-cloud"}
        backend, config = resolve_media_storage(debug=False, env=env)
        self.assertEqual(backend, "cloudinary_storage.storage.MediaCloudinaryStorage")
        self.assertIsNone(config)

    def test_production_without_credentials_raises_improperly_configured(self):
        with self.assertRaises(ImproperlyConfigured):
            resolve_media_storage(debug=False, env={})

    def test_incomplete_credentials_raise_improperly_configured(self):
        partial_env = {"CLOUDINARY_CLOUD_NAME": "demo-cloud"}
        with self.assertRaises(ImproperlyConfigured):
            resolve_media_storage(debug=False, env=partial_env)
        with self.assertRaises(ImproperlyConfigured):
            resolve_media_storage(debug=True, env=partial_env)

    def test_settings_preserve_whitenoise_and_app_order_without_deprecated_keys(self):
        installed = list(settings.INSTALLED_APPS)
        self.assertIn("cloudinary", installed)
        self.assertIn("cloudinary_storage", installed)
        self.assertGreater(
            installed.index("cloudinary_storage"),
            installed.index("django.contrib.staticfiles"),
        )
        self.assertEqual(
            settings.STORAGES["staticfiles"]["BACKEND"],
            "whitenoise.storage.CompressedStaticFilesStorage",
        )
        self.assertFalse(hasattr(settings, "DEFAULT_FILE_STORAGE"))
        self.assertFalse(hasattr(settings, "STATICFILES_STORAGE"))


@override_settings(
    STORAGES={
        "default": {"BACKEND": "django.core.files.storage.InMemoryStorage"},
        "staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"},
    }
)
class ProductImageSerializationAndUploadTests(TestCase):
    def setUp(self):
        self.artisan_user = User.objects.create_user(
            username="artisan_test",
            password="test-password-123",
            role=User.Role.ARTISAN,
        )
        self.artisan_profile = ArtisanProfile.objects.create(
            user=self.artisan_user,
            shop_name="Mellow Clay",
            craft_type=ArtisanProfile.CraftType.POTTERY,
            location="Jaipur",
        )
        self.other_artisan_user = User.objects.create_user(
            username="other_artisan",
            password="test-password-123",
            role=User.Role.ARTISAN,
        )
        ArtisanProfile.objects.create(
            user=self.other_artisan_user,
            shop_name="Other Craft",
            craft_type=ArtisanProfile.CraftType.WOODWORK,
            location="Kochi",
        )
        self.product = Product.objects.create(
            artisan=self.artisan_profile,
            name="Terracotta Vase",
            slug="terracotta-vase",
            description="Handcrafted terracotta vase.",
            category=Product.Category.POTTERY,
            price="45.00",
            stock_quantity=5,
        )
        self.client = APIClient()

    def test_product_image_serializer_returns_relative_and_absolute_urls(self):
        product_image = ProductImage.objects.create(
            product=self.product,
            image=SimpleUploadedFile("vase.png", _make_test_png_bytes(), content_type="image/png"),
            alt_text="Terracotta vase",
            is_primary=True,
        )

        # Without request context, local storage yields /media/... URL
        data_no_request = ProductImageSerializer(product_image).data
        self.assertTrue(data_no_request["image"].startswith("/media/products/"))

        # With request context, local storage yields absolute request URL
        request = APIRequestFactory().get("/api/products/")
        data_with_request = ProductImageSerializer(
            product_image,
            context={"request": request},
        ).data
        self.assertTrue(
            data_with_request["image"].startswith("http://testserver/media/products/")
        )

        # Absolute URL from remote storage (e.g. Cloudinary) is preserved verbatim
        cloudinary_url = "https://res.cloudinary.com/demo/image/upload/v1/products/vase.png"
        with patch.object(
            product_image.image.storage,
            "url",
            return_value=cloudinary_url,
        ):
            data_remote = ProductImageSerializer(
                product_image,
                context={"request": request},
            ).data
            self.assertEqual(data_remote["image"], cloudinary_url)

    def test_product_image_upload_by_owner_succeeds_and_non_owner_is_rejected(self):
        url = reverse("product-image-upload", kwargs={"pk": self.product.pk})

        self.client.force_authenticate(user=self.other_artisan_user)
        forbidden_resp = self.client.post(
            url,
            {
                "image": SimpleUploadedFile(
                    "other.png", _make_test_png_bytes(), content_type="image/png"
                ),
                "alt_text": "Other",
            },
            format="multipart",
        )
        self.assertEqual(forbidden_resp.status_code, status.HTTP_404_NOT_FOUND)

        self.client.force_authenticate(user=self.artisan_user)
        ok_resp = self.client.post(
            url,
            {
                "image": SimpleUploadedFile(
                    "owner.png", _make_test_png_bytes(), content_type="image/png"
                ),
                "alt_text": "Primary vase view",
            },
            format="multipart",
        )
        self.assertEqual(ok_resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(ok_resp.data["is_primary"])
        self.assertEqual(ok_resp.data["alt_text"], "Primary vase view")
        self.assertIn("/media/products/", ok_resp.data["image"])
