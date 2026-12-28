
import { useCallback, useEffect, useState } from 'react'
import './App.css'
import ArtisanDashboard from './ArtisanDashboard'
import { apiUrl, resolveMediaUrl } from './config/api'

const categories = [
  { name: 'Pottery', subtitle: 'Made from earth', icon: '◒' },
  { name: 'Jewellery', subtitle: 'Little treasures', icon: '✳' },
  { name: 'Crochet', subtitle: 'Woven with love', icon: '⌘' },
  { name: 'Woodwork', subtitle: 'Nature, shaped', icon: '⌁' },
  { name: 'Textiles', subtitle: 'Stories in thread', icon: '〰' },
  { name: 'Stationery', subtitle: 'Thoughtful details', icon: '✎' },
]

const formatApiError = (data) => {
  if (typeof data.detail === 'string') {
    return data.detail || 'Something went wrong.'
  }

  return (
    Object.entries(data)
      .map(([key, value]) =>
        `${key}: ${Array.isArray(value) ? value.join(', ') : value}`
      )
      .join(' | ') || 'Something went wrong.'
  )
}

function App() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [activeCategory, setActiveCategory] = useState('All')

  const [cart, setCart] = useState(null)
  const [cartOpen, setCartOpen] = useState(false)

  const [loginOpen, setLoginOpen] = useState(false)
  const [registerOpen, setRegisterOpen] = useState(false)

  const [token, setToken] = useState(
    () => sessionStorage.getItem('mellow_access') || ''
  )
const [user, setUser] = useState(null)
const [authLoading, setAuthLoading] = useState(true)

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [registerError, setRegisterError] = useState('')

  const [registerData, setRegisterData] = useState({
    username: '',
    email: '',
    password: '',
    role: 'CUSTOMER',
  })

  const [message, setMessage] = useState('')
  const [order, setOrder] = useState(null)
  const [myOrdersOpen, setMyOrdersOpen] = useState(false)
  const [myOrders, setMyOrders] = useState([])
  const [myOrdersLoading, setMyOrdersLoading] = useState(false)
  const [myOrdersError, setMyOrdersError] = useState('')
  const [busy, setBusy] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)

  const [delivery, setDelivery] = useState({
    full_name: '',
    phone_number: '',
    address_line: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'India',
  })

  const request = useCallback(async (url, options = {}, auth = true) => {
    const headers = { ...options.headers }

    if (options.body) {
      headers['Content-Type'] = 'application/json'
    }

    if (auth && token) {
      headers.Authorization = `Bearer ${token}`
    }

    const response = await fetch(url, {
      ...options,
      headers,
    })

    if (response.status === 204) return null

    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
      if (response.status === 401 && auth) {
        sessionStorage.removeItem('mellow_access')
        setToken('')
      }

      throw new Error(formatApiError(data))
    }

    return data
  }, [token])

  const loadCart = useCallback(async () => {
    if (!token) return

    try {
      const data = await request(apiUrl('/cart/'))
      setCart(data)
    } catch {
      setCart(null)
    }
  }, [token, request])

  // Load the signed-in customer's order history.
  const loadMyOrders = async () => {
    if (!token || user?.role !== 'CUSTOMER') return

    try {
      setMyOrdersLoading(true)
      setMyOrdersError('')
      const data = await request(apiUrl('/orders/'))
      setMyOrders(Array.isArray(data) ? data : data.results || [])
    } catch (err) {
      setMyOrdersError(err.message || 'Unable to load your orders.')
      setMyOrders([])
    } finally {
      setMyOrdersLoading(false)
    }
  }

  const openMyOrders = async () => {
    setMyOrdersOpen(true)
    await loadMyOrders()
  }

  useEffect(() => {
    let cancelled = false

    const fetchProducts = async () => {
      try {
        setLoading(true)
        setError('')

        const response = await fetch(apiUrl('/products/'))
        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
          throw new Error(formatApiError(data))
        }

        if (!cancelled) {
          setProducts(Array.isArray(data) ? data : data.results || [])
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    fetchProducts()

    return () => {
      cancelled = true
    }
  }, [])

  // Verify the saved access token with Django whenever the session changes.
  useEffect(() => {
    let cancelled = false

    const verifySession = async () => {
      if (!token) {
        setUser(null)
        setAuthLoading(false)
        return
      }

      setAuthLoading(true)

      try {
        const response = await fetch(apiUrl('/accounts/me/'), {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
          throw new Error(data.detail || 'Your session has expired.')
        }

        if (!cancelled) {
          setUser(data)
        }
      } catch {
        if (!cancelled) {
          sessionStorage.removeItem('mellow_access')
          setToken('')
          setUser(null)
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false)
        }
      }
    }

    verifySession()

    return () => {
      cancelled = true
    }
  }, [token])

  // Only customer accounts should load a shopping cart.
  useEffect(() => {
    let cancelled = false

    const syncCart = async () => {
      if (token && user?.role === 'CUSTOMER') {
        await loadCart()
      } else {
        queueMicrotask(() => {
          if (!cancelled) {
            setCart(null)
          }
        })
      }
    }

    syncCart()

    return () => {
      cancelled = true
    }
  }, [token, user?.role, loadCart])

  // LOGIN
  const login = async (event) => {
    event.preventDefault()
    setBusy(true)
    setLoginError('')

    try {
      const data = await request(
        apiUrl('/token/'),
        {
          method: 'POST',
          body: JSON.stringify({
            username,
            password,
          }),
        },
        false
      )

      // Ask Django for the authenticated user's actual role.
      const userResponse = await fetch(apiUrl('/accounts/me/'), {
        headers: {
          Authorization: `Bearer ${data.access}`,
        },
      })

      const userData = await userResponse.json().catch(() => ({}))

      if (!userResponse.ok) {
        throw new Error(
          userData.detail || 'Unable to verify your account.'
        )
      }

      sessionStorage.setItem('mellow_access', data.access)
      setUser(userData)
      setToken(data.access)

      setPassword('')
      setLoginOpen(false)
      setMessage(
        userData.role === 'ARTISAN'
          ? 'Welcome to your creative studio!'
          : 'Welcome back. Happy browsing!'
      )
    } catch (err) {
      setLoginError(err.message)
    } finally {
      setBusy(false)
    }
  }

  // REGISTRATION
  const register = async (event) => {
    event.preventDefault()
    setBusy(true)
    setRegisterError('')

    try {
      await request(
        apiUrl('/accounts/register/'),
        {
          method: 'POST',
          body: JSON.stringify(registerData),
        },
        false
      )

      const registeredUsername = registerData.username

      setRegisterData({
        username: '',
        email: '',
        password: '',
        role: 'CUSTOMER',
      })

      setUsername(registeredUsername)
      setPassword('')
      setRegisterOpen(false)
      setLoginOpen(true)

      setMessage('Your account has been created. Please sign in!')
    } catch (err) {
      setRegisterError(err.message)
    } finally {
      setBusy(false)
    }
  }

  // LOGOUT
  const logout = () => {
    sessionStorage.removeItem('mellow_access')
    setToken('')
    setUser(null)
    setCart(null)
    setCartOpen(false)
    setCheckoutOpen(false)
    setOrder(null)
    setMessage('You have been signed out.')
  }

  // ADD TO CART
  const addToCart = async (product) => {
    if (!token) {
      setLoginOpen(true)
      setMessage('Please sign in to add something lovely to your bag.')
      return
    }

    try {
      await request(apiUrl('/cart/add/'), {
        method: 'POST',
        body: JSON.stringify({
          product: product.id,
          quantity: 1,
        }),
      })

      await loadCart()
      setCartOpen(true)
      setMessage('A little something added to your bag.')
    } catch (err) {
      setMessage(err.message)
    }
  }

  // UPDATE CART
  const updateQuantity = async (item, quantity) => {
    if (quantity < 1) return

    try {
      await request(apiUrl(`/cart/items/${item.id}/`), {
        method: 'PATCH',
        body: JSON.stringify({ quantity }),
      })

      await loadCart()
    } catch (err) {
      setMessage(err.message)
    }
  }

  // REMOVE CART ITEM
  const removeItem = async (item) => {
    try {
      await request(apiUrl(`/cart/items/${item.id}/remove/`), {
        method: 'DELETE',
      })

      await loadCart()
    } catch (err) {
      setMessage(err.message)
    }
  }

  // PLACE ORDER
  const placeOrder = async (event) => {
    event.preventDefault()
    setBusy(true)

    try {
      const data = await request(apiUrl('/orders/create/'), {
        method: 'POST',
        body: JSON.stringify(delivery),
      })

      setOrder(data)
      setCheckoutOpen(false)
      setCartOpen(false)

      await loadCart()
    } catch (err) {
      setMessage(err.message)
    } finally {
      setBusy(false)
    }
  }

  const getImage = (product) => {
    const primary = product.images?.find((image) => image.is_primary)
    const image = primary || product.images?.[0]

    return resolveMediaUrl(image?.image)
  }

  const filteredProducts =
    activeCategory === 'All'
      ? products
      : products.filter(
          (product) =>
            product.category?.toLowerCase() ===
            activeCategory.toLowerCase()
        )

  const cartCount = cart?.total_items || 0
console.log('CURRENT AUTH STATE:', {
  username: user?.username,
  role: user?.role,
  tokenExists: Boolean(token),
  authLoading,
})
  // Show the artisan workspace only after Django verifies the ARTISAN role.
  if (authLoading) {
    return (
      <div className="store">
        <div className="status-message">
          Preparing your MADE & MELLOW experience...
        </div>
      </div>
    )
  }

  if (user?.role === 'ARTISAN') {
    return (
      <ArtisanDashboard
        user={user}
        token={token}
        onLogout={logout}
      />
    )
  }

  return (
    <div className="store">

      {/* ANNOUNCEMENT */}
      <div className="announcement">
        A little more handmade. A little more heart. <span>✳</span>
      </div>

      {/* NAVBAR */}
      <header className="navbar">

        <a href="#home" className="brand">
          MADE <span>&</span> MELLOW
          <small>THE ART OF HANDMADE LIVING</small>
        </a>

        <nav className="nav-links">
          <a href="#home">Home</a>
          <a href="#collection">Shop</a>
          <a href="#story">Our story</a>
          <a href="#craft">The crafts</a>
        </nav>

        <div className="nav-actions">

          {token ? (
            <>
              <button
                className="text-button"
                onClick={openMyOrders}
              >
                My Orders
              </button>
              <button
                className="text-button"
                onClick={logout}
              >
                Sign out
              </button>
            </>
          ) : (
            <button
              className="text-button"
              onClick={() => {
                setLoginOpen(true)
                setRegisterOpen(false)
              }}
            >
              Sign in
            </button>
          )}

          <button
            className="bag-button"
            onClick={() => {
              if (!token) {
                setLoginOpen(true)
              } else {
                setCartOpen(true)
              }
            }}
          >
            Bag <span>{cartCount}</span>
          </button>

        </div>
      </header>

      <main>

        {/* HERO */}
        <section className="hero-section" id="home">

          <div className="hero-copy">
            <div className="eyebrow">
              <span /> MADE SLOWLY. LOVED FOREVER.
            </div>

            <h1>
              Objects with<br />
              a little <em>more soul.</em>
            </h1>

            <p>
              Discover thoughtful creations, made by real hands
              and inspired by the beauty of everyday living.
            </p>

            <a href="#collection" className="primary-button">
              EXPLORE THE COLLECTION <span>↗</span>
            </a>

            <div className="hero-note">
              <span>✳</span> Thoughtfully handmade, always.
            </div>
          </div>

          <div className="hero-art">
            <img
              src="/hero.png"
              alt="Handcrafted lifestyle collection"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
            />

            <div className="hero-art-fallback">
              <span>THE BEAUTY OF</span>
              <strong>Handmade.</strong>
              <span>ONE OF A KIND. JUST LIKE YOU.</span>
            </div>

            <div className="art-stamp">
              MADE<br />WITH<br />LOVE <span>✳</span>
            </div>
          </div>

          <div className="hero-bottom">
            <span>01 / A WORLD OF HANDMADE</span>
            <span>SCROLL TO DISCOVER ↓</span>
          </div>

        </section>

        {/* INTRO */}
        <section className="intro-strip" id="story">
          <span className="section-kicker">
            A DIFFERENT KIND OF MARKETPLACE
          </span>

          <p>
            Not mass produced. Not made in a hurry.
            Just <em>beautiful things</em>, made with intention.
          </p>
        </section>

        {/* CATEGORIES */}
        <section className="category-section" id="craft">

          <div className="section-heading">
            <div>
              <span className="section-kicker">
                FIND YOUR KIND OF BEAUTIFUL
              </span>

              <h2>
                Explore by <em>craft.</em>
              </h2>
            </div>

            <span className="heading-side-note">
              MADE BY HAND. MADE TO KEEP.
            </span>
          </div>

          <div className="category-grid">
            {categories.map((category) => (
              <button
                key={category.name}
                className={`category-card ${
                  activeCategory === category.name.toUpperCase()
                    ? 'selected'
                    : ''
                }`}
                onClick={() => {
                  setActiveCategory(category.name.toUpperCase())

                  document
                    .getElementById('collection')
                    ?.scrollIntoView({ behavior: 'smooth' })
                }}
              >
                <span className="category-icon">
                  {category.icon}
                </span>

                <strong>{category.name}</strong>
                <small>{category.subtitle}</small>
                <span className="category-arrow">↗</span>
              </button>
            ))}
          </div>

        </section>

        {/* COLLECTION */}
        <section className="collection-section" id="collection">

          <div className="section-heading collection-heading">
            <div>
              <span className="section-kicker">
                THE GOOD THINGS
              </span>

              <h2>
                Made to be <em>kept.</em>
              </h2>
            </div>

            <a href="#collection" className="underlined-link">
              DISCOVER ALL ↗
            </a>
          </div>

          <div className="filter-row">
            {[
              'All',
              'POTTERY',
              'JEWELLERY',
              'CROCHET',
              'WOODWORK',
              'TEXTILES',
              'STATIONERY',
            ].map((category) => (
              <button
                key={category}
                className={
                  activeCategory === category
                    ? 'filter active'
                    : 'filter'
                }
                onClick={() => setActiveCategory(category)}
              >
                {category === 'All' ? 'Everything' : category}
              </button>
            ))}
          </div>

          {loading && (
            <div className="status-message">
              Gathering lovely things...
            </div>
          )}

          {error && (
            <div className="status-message error">
              {error}
            </div>
          )}

          {!loading && !error && filteredProducts.length === 0 && (
            <div className="status-message">
              No products in this collection just yet.
              Check back soon.
            </div>
          )}

          <div className="product-grid">
            {filteredProducts.map((product, index) => (
              <article className="product-card" key={product.id}>

                <div className="product-image">

                  {getImage(product) ? (
                    <img
                      src={getImage(product)}
                      alt={product.name}
                    />
                  ) : (
                    <div className="image-placeholder">
                      <span>✳</span>
                      <small>MADE BY HAND</small>
                    </div>
                  )}

                  <span className="product-number">
                    {String(index + 1).padStart(2, '0')}
                  </span>

                  {product.stock_quantity > 0 ? (
                    <button
                      className="quick-add"
                      onClick={() => addToCart(product)}
                    >
                      ADD TO BAG <span>+</span>
                    </button>
                  ) : (
                    <span className="sold-out">SOLD OUT</span>
                  )}

                </div>

                <div className="product-info">
                  <div>
                    <span className="product-category">
                      {product.category}
                    </span>

                    <h3>{product.name}</h3>

                    <p>
                      {product.artisan_name || 'Independent artisan'}
                    </p>
                  </div>

                  <strong>
                    ₹{Number(product.price).toLocaleString('en-IN')}
                  </strong>
                </div>

              </article>
            ))}
          </div>

        </section>

        {/* MAKER SECTION */}
        <section className="maker-section">

          <div className="maker-art">
            <div className="maker-circle">✳</div>
            <span>MADE BY REAL HANDS</span>
          </div>

          <div className="maker-copy">
            <span className="section-kicker">
              BEHIND EVERY LITTLE THING
            </span>

            <h2>
              Every maker has<br />
              a <em>story to tell.</em>
            </h2>

            <p>
              We bring together independent makers and thoughtful
              shoppers. Every creation carries a little piece of
              someone's time, skill and imagination.
            </p>

            <a href="#collection" className="underlined-link">
              MEET THE WORLD OF MAKERS ↗
            </a>
          </div>

        </section>

        {/* PROMISE */}
        <section className="promise-section">

          <div>
            <span>✳</span>
            <strong>MADE WITH CARE</strong>
            <small>Every detail matters.</small>
          </div>

          <div>
            <span>⌁</span>
            <strong>ONE OF A KIND</strong>
            <small>Made, never mass-produced.</small>
          </div>

          <div>
            <span>♡</span>
            <strong>MADE TO LAST</strong>
            <small>Good things, kept longer.</small>
          </div>

        </section>

      </main>

      {/* FOOTER */}
      <footer className="footer">

        <div>
          <a href="#home" className="brand footer-brand">
            MADE <span>&</span> MELLOW
            <small>THE ART OF HANDMADE LIVING</small>
          </a>

          <p>A marketplace for things made with heart.</p>
        </div>

        <div className="footer-right">
          <span>MADE SLOWLY. LOVED FOREVER.</span>
          <small>© 2026 MADE & MELLOW</small>
        </div>

      </footer>

      {/* TOAST */}
      {message && (
        <div className="toast" role="status">
          {message}

          <button onClick={() => setMessage('')}>
            ×
          </button>
        </div>
      )}

      {/* LOGIN MODAL */}
      {loginOpen && (
        <div
          className="overlay"
          onClick={() => setLoginOpen(false)}
        >
          <div
            className="modal"
            onClick={(e) => e.stopPropagation()}
          >

            <button
              className="close-button"
              onClick={() => setLoginOpen(false)}
            >
              ×
            </button>

            <span className="section-kicker">
              WELCOME BACK
            </span>

            <h2>
              Come on <em>in.</em>
            </h2>

            <p>
              Sign in to continue your handmade journey.
            </p>

            <form onSubmit={login}>

              <label>USERNAME</label>

              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />

              <label>PASSWORD</label>

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />

              {loginError && (
                <p className="form-error">{loginError}</p>
              )}

              <button
                className="primary-button form-submit"
                disabled={busy}
              >
                {busy ? 'SIGNING IN...' : 'SIGN IN ↗'}
              </button>

            </form>

            <p className="register-switch">
              Don't have an account?{' '}

              <button
                className="text-button"
                type="button"
                onClick={() => {
                  setLoginOpen(false)
                  setRegisterOpen(true)
                  setLoginError('')
                }}
              >
                Create account
              </button>
            </p>

          </div>
        </div>
      )}

      {/* REGISTRATION MODAL */}
      {registerOpen && (
        <div
          className="overlay"
          onClick={() => setRegisterOpen(false)}
        >
          <div
            className="modal"
            onClick={(e) => e.stopPropagation()}
          >

            <button
              className="close-button"
              onClick={() => setRegisterOpen(false)}
            >
              ×
            </button>

            <span className="section-kicker">
              A LITTLE SPACE FOR YOU
            </span>

            <h2>
              Join our <em>world.</em>
            </h2>

            <p>
              Create an account and discover things made with heart.
            </p>

            <form onSubmit={register}>

              <label>USERNAME</label>

              <input
                value={registerData.username}
                onChange={(e) =>
                  setRegisterData({
                    ...registerData,
                    username: e.target.value,
                  })
                }
                required
              />

              <label>EMAIL ADDRESS</label>

              <input
                type="email"
                value={registerData.email}
                onChange={(e) =>
                  setRegisterData({
                    ...registerData,
                    email: e.target.value,
                  })
                }
                required
              />

              <label>PASSWORD</label>

              <input
                type="password"
                minLength={8}
                value={registerData.password}
                onChange={(e) =>
                  setRegisterData({
                    ...registerData,
                    password: e.target.value,
                  })
                }
                required
              />

              <label>ACCOUNT TYPE</label>

              <select
                value={registerData.role}
                onChange={(e) =>
                  setRegisterData({
                    ...registerData,
                    role: e.target.value,
                  })
                }
              >
                <option value="CUSTOMER">
                  Customer — I love handmade
                </option>

                <option value="ARTISAN">
                  Artisan — I create handmade products
                </option>
              </select>

              {registerError && (
                <p className="form-error">
                  {registerError}
                </p>
              )}

              <button
                className="primary-button form-submit"
                disabled={busy}
              >
                {busy ? 'CREATING ACCOUNT...' : 'CREATE MY ACCOUNT ↗'}
              </button>

            </form>

            <p className="register-switch">
              Already have an account?{' '}

              <button
                className="text-button"
                type="button"
                onClick={() => {
                  setRegisterOpen(false)
                  setLoginOpen(true)
                  setRegisterError('')
                }}
              >
                Sign in
              </button>
            </p>

          </div>
        </div>
      )}

      {/* CART DRAWER */}
      {cartOpen && (
        <div
          className="overlay"
          onClick={() => setCartOpen(false)}
        >
          <aside
            className="cart-drawer"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="drawer-heading">
              <div>
                <span className="section-kicker">
                  YOUR LITTLE COLLECTION
                </span>

                <h2>Your bag.</h2>
              </div>

              <button
                className="close-button"
                onClick={() => setCartOpen(false)}
              >
                ×
              </button>
            </div>

            {!cart?.items?.length ? (
              <p className="empty-cart">
                Your bag is waiting for something lovely.
              </p>
            ) : (
              <>
                <div className="cart-items">

                  {cart.items.map((item) => (
                    <div className="cart-item" key={item.id}>

                      {item.product_image ? (
                        <img
                          src={resolveMediaUrl(item.product_image)}
                          alt={item.product_name}
                        />
                      ) : (
                        <div className="cart-placeholder">✳</div>
                      )}

                      <div className="cart-item-info">

                        <strong>{item.product_name}</strong>

                        <small>
                          ₹{Number(item.product_price).toLocaleString('en-IN')}
                        </small>

                        <div className="quantity-control">

                          <button
                            onClick={() =>
                              updateQuantity(item, item.quantity - 1)
                            }
                          >
                            −
                          </button>

                          <span>{item.quantity}</span>

                          <button
                            onClick={() =>
                              updateQuantity(item, item.quantity + 1)
                            }
                          >
                            +
                          </button>

                          <button
                            className="remove-item"
                            onClick={() => removeItem(item)}
                          >
                            REMOVE
                          </button>

                        </div>
                      </div>

                      <strong>
                        ₹{Number(item.subtotal).toLocaleString('en-IN')}
                      </strong>

                    </div>
                  ))}

                </div>

                <div className="cart-total">
                  <span>Subtotal</span>

                  <strong>
                    ₹{Number(cart.total_price).toLocaleString('en-IN')}
                  </strong>
                </div>

                <button
                  className="primary-button form-submit"
                  onClick={() => {
                    setCartOpen(false)
                    setCheckoutOpen(true)
                  }}
                >
                  CONTINUE TO CHECKOUT ↗
                </button>

              </>
            )}

          </aside>
        </div>
      )}

      {/* CHECKOUT */}
      {checkoutOpen && (
        <div
          className="overlay"
          onClick={() => setCheckoutOpen(false)}
        >
          <div
            className="modal checkout-modal"
            onClick={(e) => e.stopPropagation()}
          >

            <button
              className="close-button"
              onClick={() => setCheckoutOpen(false)}
            >
              ×
            </button>

            <span className="section-kicker">
              THE FINAL LITTLE STEP
            </span>

            <h2>
              Where shall we <em>send it?</em>
            </h2>

            <form onSubmit={placeOrder}>

              {[
                ['full_name', 'FULL NAME'],
                ['phone_number', 'PHONE NUMBER'],
                ['address_line', 'DELIVERY ADDRESS'],
                ['city', 'CITY'],
                ['state', 'STATE'],
                ['postal_code', 'POSTAL CODE'],
              ].map(([key, label]) => (
                <label key={key}>
                  {label}

                  <input
                    required
                    value={delivery[key]}
                    onChange={(e) =>
                      setDelivery({
                        ...delivery,
                        [key]: e.target.value,
                      })
                    }
                  />
                </label>
              ))}

              <label>
                COUNTRY

                <input
                  value={delivery.country}
                  onChange={(e) =>
                    setDelivery({
                      ...delivery,
                      country: e.target.value,
                    })
                  }
                  required
                />
              </label>

              <p className="payment-note">
                Payment method: Cash on Delivery
              </p>

              <button
                className="primary-button form-submit"
                disabled={busy}
              >
                {busy ? 'PLACING ORDER...' : 'PLACE MY ORDER ↗'}
              </button>

            </form>
          </div>
        </div>
      )}

      {/* CUSTOMER MY ORDERS */}
      {myOrdersOpen && (
        <div
          className="overlay"
          onClick={() => setMyOrdersOpen(false)}
        >
          <div
            className="modal my-orders-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(760px, calc(100vw - 32px))',
              maxWidth: '760px',
              maxHeight: '85vh',
              overflowY: 'auto',
            }}
          >
            <button
              className="close-button"
              onClick={() => setMyOrdersOpen(false)}
              aria-label="Close my orders"
            >
              ×
            </button>

            <span className="section-kicker">YOUR LITTLE JOURNEY</span>
            <h2>My <em>orders.</em></h2>
            <p>Every handmade piece you've ordered, all in one place.</p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '18px' }}>
              <button
                type="button"
                className="text-button"
                onClick={loadMyOrders}
                disabled={myOrdersLoading}
              >
                {myOrdersLoading ? 'REFRESHING...' : 'REFRESH ORDERS ↻'}
              </button>
            </div>

            {myOrdersLoading ? (
              <div className="status-message">Gathering your orders...</div>
            ) : myOrdersError ? (
              <div className="status-message error">{myOrdersError}</div>
            ) : myOrders.length === 0 ? (
              <div className="status-message">
                You haven't placed any orders yet. Your next handmade find is waiting.
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '18px' }}>
                {myOrders.map((customerOrder) => (
                  <article
                    key={customerOrder.id}
                    style={{
                      border: '1px solid #dedbd2',
                      padding: '18px',
                      background: '#faf9f5',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                      <div>
                        <span className="section-kicker">ORDER NUMBER</span>
                        <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>
                          {customerOrder.order_number}
                        </strong>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span className="section-kicker">ORDER DATE</span>
                        <strong style={{ display: 'block' }}>
                          {customerOrder.created_at
                            ? new Date(customerOrder.created_at).toLocaleDateString('en-IN', {
                                day: '2-digit', month: 'short', year: 'numeric',
                              })
                            : '—'}
                        </strong>
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid #dedbd2', margin: '14px 0' }} />

                    {(customerOrder.items || []).map((item) => (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: '14px',
                          padding: '10px 0',
                          borderBottom: '1px solid #e8e5dd',
                        }}
                      >
                        <div>
                          <strong>{item.product_name}</strong>
                          <div style={{ fontSize: '13px', color: '#77736b', marginTop: '5px' }}>
                            Qty: {item.quantity} · ₹{Number(item.unit_price).toLocaleString('en-IN')} each
                          </div>
                          <div style={{ fontSize: '13px', marginTop: '6px' }}>
                            Item status: <strong>{String(item.status || 'PLACED').replaceAll('_', ' ')}</strong>
                          </div>
                        </div>
                        <strong style={{ whiteSpace: 'nowrap' }}>
                          ₹{Number(item.subtotal || 0).toLocaleString('en-IN')}
                        </strong>
                      </div>
                    ))}

                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', marginTop: '14px' }}>
                      <div>
                        <span className="section-kicker">PAYMENT</span>
                        <strong style={{ display: 'block' }}>
                          {customerOrder.payment_method === 'COD' ? 'Cash on Delivery' : customerOrder.payment_method}
                          {' · '}{customerOrder.payment_status}
                        </strong>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span className="section-kicker">ORDER TOTAL</span>
                        <strong style={{ display: 'block', fontSize: '20px' }}>
                          ₹{Number(customerOrder.total_amount || 0).toLocaleString('en-IN')}
                        </strong>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ORDER SUCCESS */}
      {order && (
        <div className="overlay">
          <div className="modal success-modal">

            <div className="success-symbol">✓</div>

            <span className="section-kicker">
              SOMETHING LOVELY IS ON ITS WAY
            </span>

            <h2>
              Thank <em>you.</em>
            </h2>

            <p>
              Your order has been placed successfully.
            </p>

            <div className="order-summary">

              <span>ORDER NUMBER</span>
              <strong>{order.order_number}</strong>

              <span>ORDER TOTAL</span>
              <strong>
                ₹{Number(order.total_amount).toLocaleString('en-IN')}
              </strong>

              <span>PAYMENT</span>
              <strong>Cash on Delivery</strong>

            </div>

            <button
              className="primary-button form-submit"
              onClick={() => setOrder(null)}
            >
              BACK TO SHOPPING ↗
            </button>

          </div>
        </div>
      )}

    </div>
  )
}

export default App
