import { useCallback, useEffect, useState } from 'react'
import './App.css'
import { apiUrl, resolveMediaUrl } from './config/api'

const categories = [
  'POTTERY',
  'JEWELLERY',
  'CROCHET',
  'WOODWORK',
  'TEXTILES',
  'STATIONERY',
  'OTHER',
]

const buildProductSlug = (name) => {
  const slugBase = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

  return `${slugBase}-${Date.now()}`
}

function ArtisanDashboard({ user, token, onLogout }) {
  const [profile, setProfile] = useState(null)
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [orderUpdatingId, setOrderUpdatingId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showProductForm, setShowProductForm] = useState(false)
  const [showProfileForm, setShowProfileForm] = useState(false)
  const [profileBusy, setProfileBusy] = useState(false)
  const [profileForm, setProfileForm] = useState({
    shop_name: '',
    craft_type: 'OTHER',
    bio: '',
    location: '',
    years_of_experience: 0,
  })
  const [busy, setBusy] = useState(false)
  const [uploadingProductId, setUploadingProductId] = useState(null)

  const [productData, setProductData] = useState({
    name: '',
    description: '',
    category: 'CROCHET',
    price: '',
    stock_quantity: 1,
    is_handmade: true,
    is_customizable: false,
    is_active: true,
  })

  const headers = {
    Authorization: `Bearer ${token}`,
  }

  const loadDashboard = useCallback(async () => {
    const dashboardHeaders = { Authorization: `Bearer ${token}` }
    setLoading(true)
    setError('')

    try {
      const [profileResponse, productsResponse] = await Promise.all([
        fetch(apiUrl('/artisans/profile/me/'), { headers: dashboardHeaders }),
        fetch(apiUrl('/products/mine/'), { headers: dashboardHeaders }),
      ])

      const profileData = await profileResponse.json().catch(() => ({}))
      const productsData = await productsResponse.json().catch(() => [])

      if (!profileResponse.ok) {
        throw new Error(
          profileData.detail || 'Unable to load your shop profile.'
        )
      }

      if (!productsResponse.ok) {
        throw new Error(
          productsData.detail || 'Unable to load your products.'
        )
      }

      setProfile(profileData)
      setProfileForm({
        shop_name: profileData.shop_name || '',
        craft_type: profileData.craft_type || 'OTHER',
        bio: profileData.bio || '',
        location: profileData.location || '',
        years_of_experience: profileData.years_of_experience ?? 0,
      })
      setProducts(
        Array.isArray(productsData)
          ? productsData
          : productsData.results || []
      )

      // Artisan-only endpoint: the backend returns only this artisan's order items.
      setOrdersLoading(true)
      try {
        const ordersResponse = await fetch(apiUrl('/orders/artisan/'), {
          headers: dashboardHeaders,
        })
        const ordersData = await ordersResponse.json().catch(() => [])

        if (!ordersResponse.ok) {
          throw new Error(
            ordersData.detail || 'Unable to load your orders.'
          )
        }

        setOrders(
          Array.isArray(ordersData)
            ? ordersData
            : ordersData.results || []
        )
      } catch (ordersError) {
        setMessage(ordersError.message)
      } finally {
        setOrdersLoading(false)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    const fetchDashboard = async () => {
      await loadDashboard()
    }

    fetchDashboard()
  }, [token, loadDashboard])

  const updateProfile = async (event) => {
    event.preventDefault()
    setProfileBusy(true)
    setMessage('')

    try {
      const response = await fetch(apiUrl('/artisans/profile/me/'), {
        method: 'PUT',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...profileForm,
          years_of_experience: Number(profileForm.years_of_experience),
        }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        const detail =
          data.detail ||
          Object.entries(data)
            .map(([key, value]) =>
              `${key}: ${Array.isArray(value) ? value.join(', ') : value}`
            )
            .join(' | ')

        throw new Error(detail || 'Unable to update your shop profile.')
      }

      setProfile(data)
      setProfileForm({
        shop_name: data.shop_name || '',
        craft_type: data.craft_type || 'OTHER',
        bio: data.bio || '',
        location: data.location || '',
        years_of_experience: data.years_of_experience ?? 0,
      })
      setShowProfileForm(false)
      setMessage('Your shop profile has been updated.')
    } catch (err) {
      setMessage(err.message)
    } finally {
      setProfileBusy(false)
    }
  }

  const createProduct = async (event) => {
    event.preventDefault()
    setBusy(true)
    setMessage('')

    try {
      const payload = {
        ...productData,
        slug: buildProductSlug(productData.name),
        price: Number(productData.price),
        stock_quantity: Number(productData.stock_quantity),
      }

      const response = await fetch(apiUrl('/products/create/'), {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        const detail =
          data.detail ||
          Object.entries(data)
            .map(([key, value]) =>
              `${key}: ${Array.isArray(value) ? value.join(', ') : value}`
            )
            .join(' | ')

        throw new Error(detail || 'Unable to create product.')
      }

      setProducts((current) => [data, ...current])
      setProductData({
        name: '',
        description: '',
        category: 'CROCHET',
        price: '',
        stock_quantity: 1,
        is_handmade: true,
        is_customizable: false,
        is_active: true,
      })
      setShowProductForm(false)
      setMessage('Your product has been added successfully.')
    } catch (err) {
      setMessage(err.message)
    } finally {
      setBusy(false)
    }
  }

  // Upload an image to an existing product using multipart/form-data.
  const uploadProductImage = async (event, product) => {
    event.preventDefault()

    const form = event.currentTarget
    const imageFile = form.elements.image.files?.[0]
    const altText = form.elements.alt_text.value.trim()
    const isPrimary = form.elements.is_primary.checked

    if (!imageFile) {
      setMessage('Please choose an image before uploading.')
      return
    }

    setUploadingProductId(product.id)
    setMessage('')

    try {
      const formData = new FormData()
      formData.append('image', imageFile)
      formData.append('alt_text', altText || product.name)
      formData.append('is_primary', isPrimary ? 'true' : 'false')

      const response = await fetch(apiUrl(`/products/${product.id}/images/`), {
        method: 'POST',
        headers,
        body: formData,
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        const detail =
          data.detail ||
          Object.entries(data)
            .map(([key, value]) =>
              `${key}: ${Array.isArray(value) ? value.join(', ') : value}`
            )
            .join(' | ')

        throw new Error(detail || 'Unable to upload product image.')
      }

      form.reset()
      await loadDashboard()
      setMessage('Product image uploaded successfully.')
    } catch (err) {
      setMessage(err.message)
    } finally {
      setUploadingProductId(null)
    }
  }

  const updateOrderItemStatus = async (item, nextStatus) => {
    setOrderUpdatingId(item.id)
    setMessage('')

    try {
      const response = await fetch(
        apiUrl(`/orders/artisan/items/${item.id}/status/`),
        {
          method: 'PATCH',
          headers: {
            ...headers,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      )

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        const detail =
          data.detail ||
          Object.entries(data)
            .map(([key, value]) =>
              `${key}: ${Array.isArray(value) ? value.join(', ') : value}`
            )
            .join(' | ')

        throw new Error(detail || 'Unable to update order status.')
      }

      setOrders((current) =>
        current.map((orderItem) =>
          orderItem.id === data.id ? { ...orderItem, ...data } : orderItem
        )
      )
      setMessage('Order status updated successfully.')
    } catch (err) {
      setMessage(err.message)
    } finally {
      setOrderUpdatingId(null)
    }
  }

  const updateProductStatus = async (product) => {
    try {
      const response = await fetch(apiUrl(`/products/${product.id}/`), {
        method: 'PATCH',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          is_active: !product.is_active,
        }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.detail || 'Unable to update product.')
      }

      setProducts((current) =>
        current.map((item) => item.id === data.id ? data : item)
      )

      setMessage(
        data.is_active
          ? 'Product is now visible in the marketplace.'
          : 'Product has been hidden from the marketplace.'
      )
    } catch (err) {
      setMessage(err.message)
    }
  }

  const totalProducts = products.length
  const activeProducts = products.filter((item) => item.is_active).length
  const totalStock = products.reduce(
    (total, item) => total + Number(item.stock_quantity || 0),
    0
  )

  return (
    <div className="artisan-dashboard">
      <div className="artisan-topbar">
        <a href="#artisan-home" className="brand">
          MADE <span>&</span> MELLOW
          <small>ARTISAN STUDIO</small>
        </a>

        <div className="artisan-top-actions">
          <span>{user.username}</span>
          <button className="text-button" onClick={onLogout}>
            SIGN OUT
          </button>
        </div>
      </div>

      <main className="artisan-main" id="artisan-home">
        <div className="artisan-welcome">
          <div>
            <span className="section-kicker">YOUR CREATIVE SPACE</span>
            <h1>
              Welcome to your <em>studio.</em>
            </h1>
            <p>
              A little space to manage your shop, your creations
              and the stories behind them.
            </p>
          </div>

          <div className="artisan-welcome-mark">✳</div>
        </div>

        {loading ? (
          <div className="status-message">Preparing your studio...</div>
        ) : error ? (
          <div className="status-message error">{error}</div>
        ) : (
          <>
            <section className="artisan-profile-card">
              <div>
                <span className="section-kicker">YOUR SHOP</span>
                <h2>{profile.shop_name}</h2>
                <p>{profile.bio || 'Tell customers the story of your craft.'}</p>
                <small>
                  {profile.craft_type} · {profile.location} · {profile.years_of_experience} years of experience
                </small>
                <button
                  className="text-button artisan-edit-profile-button"
                  type="button"
                  onClick={() => {
                    setProfileForm({
                      shop_name: profile.shop_name || '',
                      craft_type: profile.craft_type || 'OTHER',
                      bio: profile.bio || '',
                      location: profile.location || '',
                      years_of_experience: profile.years_of_experience ?? 0,
                    })
                    setShowProfileForm((current) => !current)
                  }}
                >
                  {showProfileForm ? 'CLOSE PROFILE EDITOR' : 'EDIT SHOP PROFILE'}
                </button>
              </div>

              <div className="artisan-verification">
                <span>{profile.is_verified ? '✓' : '○'}</span>
                {profile.is_verified ? 'VERIFIED MAKER' : 'PROFILE NOT VERIFIED'}
              </div>
            </section>

            {showProfileForm && (
              <form className="artisan-product-form artisan-profile-form" onSubmit={updateProfile}>
                <h3>Edit your shop details</h3>

                <label>
                  SHOP NAME
                  <input
                    value={profileForm.shop_name}
                    onChange={(event) => setProfileForm({
                      ...profileForm,
                      shop_name: event.target.value,
                    })}
                    required
                    maxLength={150}
                  />
                </label>

                <label>
                  CRAFT TYPE
                  <select
                    value={profileForm.craft_type}
                    onChange={(event) => setProfileForm({
                      ...profileForm,
                      craft_type: event.target.value,
                    })}
                    required
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </label>

                <label>
                  SHOP STORY / BIO
                  <textarea
                    value={profileForm.bio}
                    onChange={(event) => setProfileForm({
                      ...profileForm,
                      bio: event.target.value,
                    })}
                    rows={4}
                  />
                </label>

                <div className="artisan-form-grid">
                  <label>
                    LOCATION
                    <input
                      value={profileForm.location}
                      onChange={(event) => setProfileForm({
                        ...profileForm,
                        location: event.target.value,
                      })}
                      required
                    />
                  </label>

                  <label>
                    YEARS OF EXPERIENCE
                    <input
                      type="number"
                      min="0"
                      value={profileForm.years_of_experience}
                      onChange={(event) => setProfileForm({
                        ...profileForm,
                        years_of_experience: event.target.value,
                      })}
                      required
                    />
                  </label>
                </div>

                <button className="primary-button artisan-submit" type="submit" disabled={profileBusy}>
                  {profileBusy ? 'SAVING PROFILE...' : 'SAVE SHOP PROFILE ↗'}
                </button>
              </form>
            )}

            <section className="artisan-stats">
              <div>
                <span>TOTAL PRODUCTS</span>
                <strong>{totalProducts}</strong>
              </div>
              <div>
                <span>ACTIVE PRODUCTS</span>
                <strong>{activeProducts}</strong>
              </div>
              <div>
                <span>TOTAL STOCK</span>
                <strong>{totalStock}</strong>
              </div>
            </section>

            <section className="artisan-orders-section">
              <div className="artisan-section-heading">
                <div>
                  <span className="section-kicker">CUSTOMER PURCHASES</span>
                  <h2>Manage your <em>orders.</em></h2>
                </div>
                <span className="artisan-order-count">
                  {orders.length} ORDER ITEM{orders.length === 1 ? '' : 'S'}
                </span>
              </div>

              {ordersLoading ? (
                <div className="status-message">Loading your orders...</div>
              ) : orders.length === 0 ? (
                <div className="status-message">
                  No orders for your creations yet. New customer purchases will appear here.
                </div>
              ) : (
                <div className="artisan-orders-list">
                  {orders.map((item) => (
                    <article className="artisan-order-card" key={item.id}>
                      <div className="artisan-order-card-heading">
                        <div>
                          <span className="section-kicker">ORDER ITEM #{item.id}</span>
                          <h3>{item.product_name}</h3>
                          <small>
                            Order {String(item.order_number || '').slice(0, 8).toUpperCase()}
                            {' · '}
                            {item.order_created_at
                              ? new Date(item.order_created_at).toLocaleString()
                              : ''}
                          </small>
                        </div>
                        <span className={`artisan-order-status status-${String(item.status || '').toLowerCase()}`}>
                          {String(item.status || 'PLACED').replaceAll('_', ' ')}
                        </span>
                      </div>

                      <div className="artisan-order-facts">
                        <div>
                          <span>QUANTITY</span>
                          <strong>{item.quantity}</strong>
                        </div>
                        <div>
                          <span>UNIT PRICE</span>
                          <strong>₹{Number(item.unit_price || 0).toFixed(2)}</strong>
                        </div>
                        <div>
                          <span>ITEM TOTAL</span>
                          <strong>₹{Number(item.subtotal || 0).toFixed(2)}</strong>
                        </div>
                        <div>
                          <span>PAYMENT</span>
                          <strong>{item.payment_method || 'COD'} · {item.payment_status || 'PENDING'}</strong>
                        </div>
                      </div>

                      <div className="artisan-order-customer">
                        <span className="section-kicker">DELIVERY DETAILS</span>
                        <strong>{item.full_name}</strong>
                        <span>{item.phone_number}</span>
                        <span>
                          {item.address_line}, {item.city}, {item.state} {item.postal_code}, {item.country}
                        </span>
                      </div>

                      <div className="artisan-order-actions">
                        <label>
                          UPDATE ITEM STATUS
                          <select
                            value={item.status || 'PLACED'}
                            disabled={orderUpdatingId === item.id || ['DELIVERED', 'CANCELLED'].includes(item.status)}
                            onChange={(event) => updateOrderItemStatus(item, event.target.value)}
                          >
                            <option value="PLACED">Placed</option>
                            <option value="CONFIRMED">Confirmed</option>
                            <option value="PROCESSING">Processing</option>
                            <option value="SHIPPED">Shipped</option>
                            <option value="DELIVERED">Delivered</option>
                            <option value="CANCELLED">Cancelled</option>
                          </select>
                        </label>
                        {orderUpdatingId === item.id && <small>Updating...</small>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="artisan-products-section">
              <div className="artisan-section-heading">
                <div>
                  <span className="section-kicker">YOUR CREATIONS</span>
                  <h2>Manage your <em>products.</em></h2>
                </div>

                <button
                  className="primary-button"
                  onClick={() => setShowProductForm(!showProductForm)}
                >
                  {showProductForm ? 'CLOSE FORM' : 'ADD A PRODUCT'}
                  <span>{showProductForm ? '−' : '+'}</span>
                </button>
              </div>

              {message && (
                <div className="artisan-message" role="status">
                  {message}
                  <button onClick={() => setMessage('')}>×</button>
                </div>
              )}

              {showProductForm && (
                <form className="artisan-product-form" onSubmit={createProduct}>
                  <h3>Add a new creation</h3>

                  <label>
                    PRODUCT NAME
                    <input
                      value={productData.name}
                      onChange={(e) =>
                        setProductData({
                          ...productData,
                          name: e.target.value,
                        })
                      }
                      required
                    />
                  </label>

                  <label>
                    DESCRIPTION
                    <textarea
                      value={productData.description}
                      onChange={(e) =>
                        setProductData({
                          ...productData,
                          description: e.target.value,
                        })
                      }
                      required
                    />
                  </label>

                  <div className="artisan-form-grid">
                    <label>
                      CATEGORY
                      <select
                        value={productData.category}
                        onChange={(e) =>
                          setProductData({
                            ...productData,
                            category: e.target.value,
                          })
                        }
                      >
                        {categories.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      PRICE (₹)
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        value={productData.price}
                        onChange={(e) =>
                          setProductData({
                            ...productData,
                            price: e.target.value,
                          })
                        }
                        required
                      />
                    </label>

                    <label>
                      STOCK QUANTITY
                      <input
                        type="number"
                        min="0"
                        value={productData.stock_quantity}
                        onChange={(e) =>
                          setProductData({
                            ...productData,
                            stock_quantity: e.target.value,
                          })
                        }
                        required
                      />
                    </label>
                  </div>

                  <label className="artisan-check">
                    <input
                      type="checkbox"
                      checked={productData.is_customizable}
                      onChange={(e) =>
                        setProductData({
                          ...productData,
                          is_customizable: e.target.checked,
                        })
                      }
                    />
                    This product can be customized
                  </label>

                  <button
                    className="primary-button artisan-submit"
                    disabled={busy}
                  >
                    {busy ? 'ADDING PRODUCT...' : 'SAVE PRODUCT ↗'}
                  </button>
                </form>
              )}

              {products.length === 0 ? (
                <div className="status-message">
                  Your studio is waiting for its first creation.
                </div>
              ) : (
                <div className="artisan-product-list">
                  {products.map((product) => {
                    const primary =
                      product.images?.find((image) => image.is_primary) ||
                      product.images?.[0]

                    return (
                      <article className="artisan-product-row" key={product.id}>
                        {primary ? (
                          <img src={resolveMediaUrl(primary.image)} alt={product.name} />
                        ) : (
                          <div className="artisan-product-placeholder">✳</div>
                        )}

                        <div className="artisan-product-details">
                          <span>{product.category}</span>
                          <h3>{product.name}</h3>
                          <p>₹{Number(product.price).toLocaleString('en-IN')}</p>
                          <small>
                            {product.stock_quantity} in stock
                          </small>
                        </div>

                        <div className="artisan-product-actions">
                          <form
                            className="artisan-image-upload"
                            onSubmit={(event) => uploadProductImage(event, product)}
                          >
                            <label>
                              PRODUCT IMAGE
                              <input
                                type="file"
                                name="image"
                                accept="image/*"
                                required
                              />
                            </label>

                            <label>
                              IMAGE DESCRIPTION
                              <input
                                type="text"
                                name="alt_text"
                                placeholder={product.name}
                              />
                            </label>

                            <label className="artisan-check">
                              <input
                                type="checkbox"
                                name="is_primary"
                                defaultChecked={!primary}
                              />
                              Set as primary image
                            </label>

                            <button
                              className="text-button"
                              type="submit"
                              disabled={uploadingProductId === product.id}
                            >
                              {uploadingProductId === product.id
                                ? 'UPLOADING...'
                                : 'UPLOAD IMAGE'}
                            </button>
                          </form>

                          <span className={product.is_active ? 'active-label' : 'inactive-label'}>
                            {product.is_active ? 'ACTIVE' : 'HIDDEN'}
                          </span>

                          <button
                            className="text-button"
                            onClick={() => updateProductStatus(product)}
                          >
                            {product.is_active ? 'HIDE PRODUCT' : 'PUBLISH PRODUCT'}
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <footer className="artisan-footer">
        MADE & MELLOW · MADE SLOWLY. LOVED FOREVER.
      </footer>
    </div>
  )
}

export default ArtisanDashboard