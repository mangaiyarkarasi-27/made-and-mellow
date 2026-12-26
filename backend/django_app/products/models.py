
from django.db import models
from artisans.models import ArtisanProfile


class Product(models.Model):

    class Category(models.TextChoices):
        POTTERY = "POTTERY", "Pottery"
        JEWELLERY = "JEWELLERY", "Handmade Jewellery"
        WOODWORK = "WOODWORK", "Wooden Products"
        TEXTILES = "TEXTILES", "Handmade Clothing & Textiles"
        CROCHET = "CROCHET", "Crochet"
        STATIONERY = "STATIONERY", "Handmade Stationery"
        OTHER = "OTHER", "Other Crafts"

    artisan = models.ForeignKey(
        ArtisanProfile,
        on_delete=models.CASCADE,
        related_name="products"
    )

    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True)
    description = models.TextField()

    category = models.CharField(
        max_length=20,
        choices=Category.choices
    )

    price = models.DecimalField(max_digits=10, decimal_places=2)
    stock_quantity = models.PositiveIntegerField(default=0)

    is_handmade = models.BooleanField(default=True)
    is_customizable = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name


class ProductImage(models.Model):

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="images"
    )

    image = models.ImageField(upload_to="products/")
    alt_text = models.CharField(max_length=200, blank=True)
    is_primary = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Image for {self.product.name}"
