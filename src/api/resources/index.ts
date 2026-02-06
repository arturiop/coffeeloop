import { Router } from 'express'
import SessionBoot from './session-boot'

const router = Router()

router.get('/session-boot', SessionBoot.logSession)


export default router