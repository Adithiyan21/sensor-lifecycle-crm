import { CATALOGUE } from '../lib/catalogue.js'

const FIRST_NAMES = [
  'Aarav', 'Ananya', 'Arjun', 'Divya', 'Ishaan', 'Kavya', 'Kiran', 'Meera', 'Nikhil', 'Priya',
  'Rahul', 'Riya', 'Rohan', 'Sanjay', 'Sneha', 'Vikram', 'Aditi', 'Deepak', 'Farah', 'Hari',
]
const LAST_NAMES = ['Kumar', 'Rao', 'Nair', 'Iyer', 'Reddy', 'Shah', 'Menon', 'Das']
const CITIES = [
  'Chennai', 'Coimbatore', 'Madurai', 'Tiruchirappalli', 'Salem', 'Erode', 'Tirunelveli', 'Vellore',
  'Kochi', 'Kozhikode', 'Thrissur', 'Kannur', 'Thiruvananthapuram', 'Mysuru', 'Bengaluru', 'Hyderabad',
  'Puducherry', 'Tiruppur', 'Kottayam', 'Palakkad',
]
const AREAS = ['Adyar', 'RS Puram', 'Anna Nagar', 'Gandhipuram', 'City Centre', 'West End', 'Market Road', 'Industrial Estate']

const POSITIVE_REVIEWS = [
  { title: 'Terrific purchase', body: 'Setup was straightforward, and the readings have been consistent during daily use.' },
  { title: 'Works very well', body: 'The response is quick and dependable. It has been a useful addition to our setup.' },
  { title: 'Happy with the quality', body: 'The product feels well made and has been working reliably since installation.' },
  { title: 'Good experience', body: 'Clear operation and dependable performance. I would recommend it for similar needs.' },
  { title: 'Just what we needed', body: 'It has made monitoring easier, and the setup has been stable so far.' },
  { title: 'Reliable product', body: 'The sensor has been consistent, and day-to-day use has been simple.' },
  { title: 'A great addition', body: 'Installation went smoothly and the product has performed as described.' },
  { title: 'Very satisfied', body: 'Good build quality and dependable results for our regular use.' },
  { title: 'Easy to work with', body: 'The instructions were clear, and the product has been operating without issues.' },
  { title: 'Worth the purchase', body: 'It is practical, simple to use, and has met our requirements well.' },
  { title: 'Good performance', body: 'The readings are steady, and the product has been easy to maintain.' },
  { title: 'A dependable choice', body: 'We have had a positive experience with the product and its overall performance.' },
]
const AVERAGE_REVIEWS = [
  { title: 'Average experience', body: 'It works as expected, but the initial setup took longer than I anticipated.' },
  { title: 'Decent product', body: 'The main function is fine, though the instructions could be clearer.' },
  { title: 'Does the job', body: 'Performance is acceptable so far, but installation needed extra effort.' },
  { title: 'Could be easier to set up', body: 'It is working now, although getting everything configured took some time.' },
  { title: 'Meets basic needs', body: 'The product is useful, but I expected a simpler setup process.' },
  { title: 'Fair for the price', body: 'It performs its main job, with a few small improvements still possible.' },
]

const REVIEW_AGES = ['3 months ago', '2 months ago', '1 month ago', '3 weeks ago']
const RATINGS = [5, 5, 4, 3]

export function getSampleReviews(product) {
  const productIndex = Math.max(0, CATALOGUE.findIndex((item) => item.code === product.code))

  return RATINGS.map((rating, reviewIndex) => {
    const identityIndex = productIndex * RATINGS.length + reviewIndex
    const firstName = FIRST_NAMES[identityIndex % FIRST_NAMES.length]
    const lastName = LAST_NAMES[Math.floor(identityIndex / FIRST_NAMES.length)]
    const location = `${CITIES[identityIndex % CITIES.length]}, ${AREAS[Math.floor(identityIndex / CITIES.length)]}`
    const templates = rating === 3 ? AVERAGE_REVIEWS : POSITIVE_REVIEWS
    const templateIndex = (productIndex * 3 + reviewIndex * 5) % templates.length

    return {
      rating,
      ...templates[templateIndex],
      body: `${templates[templateIndex].body} This ${product.name.toLowerCase()} has been part of our setup.`,
      customer: `${firstName} ${lastName}`,
      location,
      date: REVIEW_AGES[reviewIndex],
    }
  })
}
