
from django.contrib import admin
from .models import ArtisanProfile


@admin.register(ArtisanProfile)
class ArtisanProfileAdmin(admin.ModelAdmin):
    list_display = (
        "shop_name",
        "user",
        "craft_type",
        "location",
        "is_verified",
    )

    list_filter = ("craft_type", "is_verified")

    search_fields = ("shop_name", "user__username", "location")

    list_editable = ("is_verified",)
