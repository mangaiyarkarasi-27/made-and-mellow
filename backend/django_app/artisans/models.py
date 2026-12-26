
from django.conf import settings
from django.db import models


class ArtisanProfile(models.Model):

    class CraftType(models.TextChoices):
        POTTERY = "POTTERY", "Pottery"
        JEWELLERY = "JEWELLERY", "Handmade Jewellery"
        WOODWORK = "WOODWORK", "Wooden Products"
        TEXTILES = "TEXTILES", "Handmade Clothing & Textiles"
        CROCHET = "CROCHET", "Crochet"
        STATIONERY = "STATIONERY", "Handmade Stationery"
        OTHER = "OTHER", "Other Crafts"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="artisan_profile"
    )

    shop_name = models.CharField(max_length=150)

    craft_type = models.CharField(
        max_length=20,
        choices=CraftType.choices
    )

    bio = models.TextField(
        blank=True,
        help_text="Tell customers about yourself and your craft."
    )

    location = models.CharField(max_length=150)

    years_of_experience = models.PositiveIntegerField(default=0)

    is_verified = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.shop_name
